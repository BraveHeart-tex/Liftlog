import { styled } from 'nativewind';
import { MOTION_SPRING } from '@/src/lib/animations/motion.constants';
import { useReducedMotion } from '@/src/lib/animations/use-reduced-motion.hook';
import {
  triggerHapticDragEnd,
  triggerHapticDragStart,
  triggerHapticSelection
} from '@/src/lib/haptics/haptics';
import {
  useCallback,
  useMemo,
  useState,
  type ReactElement,
  type ReactNode
} from 'react';
import type { ViewStyle } from 'react-native';
import { useSharedValue, withSpring } from 'react-native-reanimated';
import { runOnJS } from 'react-native-worklets';
import ReorderableListBase, {
  reorderItems,
  useIsActive,
  useReorderableDrag,
  type ReorderableListDragEndEvent,
  type ReorderableListCellAnimations,
  type ReorderableListDragStartEvent,
  type ReorderableListIndexChangeEvent,
  type ReorderableListProps as LibraryReorderableListProps
} from 'react-native-reorderable-list';

const LIFTED_SCALE = 1.03;
const LIFTED_OPACITY = 0.96;
// Reduced motion keeps the dragged row still (docs/reduced-motion.md).
const STILL_CELL_ANIMATIONS: ReorderableListCellAnimations = {
  transform: [],
  opacity: 1
};

const StyledReorderableListBase = styled(ReorderableListBase, {
  className: 'style',
  contentContainerClassName: 'contentContainerStyle'
});

const StyledReorderableList = StyledReorderableListBase as unknown as <T>(
  props: LibraryReorderableListProps<T> & {
    className?: string;
    contentContainerClassName?: string;
  }
) => ReactNode;

interface ReorderableListRenderItemInfo<T> {
  item: T;
  index: number;
  isDragging: boolean;
  isReordering: boolean;
}

export type ReorderableListRenderItem<T> = (
  info: ReorderableListRenderItemInfo<T>
) => ReactElement | null;

interface ReorderableListItemProps<T> {
  item: T;
  index: number;
  isReordering: boolean;
  renderItem: ReorderableListRenderItem<T>;
}

function ReorderableListItem<T>({
  item,
  index,
  isReordering,
  renderItem
}: ReorderableListItemProps<T>) {
  const isDragging = useIsActive();

  return renderItem({ item, index, isDragging, isReordering });
}

interface ReorderableListProps<T> {
  data: T[];
  keyExtractor: (item: T, index: number) => string;
  renderItem: ReorderableListRenderItem<T>;
  onReorder: (data: T[]) => void;
  className?: string;
  contentContainerClassName?: string;
}

export function ReorderableList<T>({
  data,
  keyExtractor,
  renderItem,
  onReorder,
  className,
  contentContainerClassName
}: ReorderableListProps<T>) {
  const reduceMotion = useReducedMotion();
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const isReordering = draggingIndex !== null;
  // The library types the cell transform with React Native's animatable number.
  const liftScale = useSharedValue<NonNullable<ViewStyle['opacity']>>(1);
  const liftOpacity = useSharedValue(1);
  const liftedCellAnimations = useMemo<ReorderableListCellAnimations>(
    () => ({ transform: [{ scale: liftScale }], opacity: liftOpacity }),
    [liftOpacity, liftScale]
  );

  const startDragFromUI = useCallback((index: number) => {
    triggerHapticDragStart('reorder pickup');
    setDraggingIndex(index);
  }, []);

  const tickSlotFromUI = useCallback(() => {
    triggerHapticSelection('reorder slot');
  }, []);

  const endDragFromUI = useCallback(() => {
    triggerHapticDragEnd('reorder drop');
    setDraggingIndex(null);
  }, []);

  const handleDragStart = useCallback(
    ({ index }: ReorderableListDragStartEvent) => {
      'worklet';

      liftScale.value = withSpring(LIFTED_SCALE, MOTION_SPRING.press);
      liftOpacity.value = withSpring(LIFTED_OPACITY, MOTION_SPRING.press);
      runOnJS(startDragFromUI)(index);
    },
    [liftOpacity, liftScale, startDragFromUI]
  );

  const handleIndexChange = useCallback(
    (_event: ReorderableListIndexChangeEvent) => {
      'worklet';

      runOnJS(tickSlotFromUI)();
    },
    [tickSlotFromUI]
  );

  const handleDragEnd = useCallback(
    (_event: ReorderableListDragEndEvent) => {
      'worklet';

      liftScale.value = withSpring(1, MOTION_SPRING.release);
      liftOpacity.value = withSpring(1, MOTION_SPRING.release);
      runOnJS(endDragFromUI)();
    },
    [endDragFromUI, liftOpacity, liftScale]
  );

  const handleReorder = useCallback(
    ({ from, to }: { from: number; to: number }) => {
      if (from === to) {
        return;
      }

      onReorder(reorderItems(data, from, to));
    },
    [data, onReorder]
  );

  const renderReorderableItem = useCallback(
    ({ item, index }: { item: T; index: number }) => (
      <ReorderableListItem
        item={item}
        index={index}
        isReordering={isReordering}
        renderItem={renderItem}
      />
    ),
    [isReordering, renderItem]
  );

  return (
    <StyledReorderableList
      animationDuration={reduceMotion ? 0 : 120}
      cellAnimations={
        reduceMotion ? STILL_CELL_ANIMATIONS : liftedCellAnimations
      }
      className={className}
      contentContainerClassName={contentContainerClassName}
      data={data}
      extraData={draggingIndex}
      keyExtractor={keyExtractor}
      onDragEnd={handleDragEnd}
      onDragStart={handleDragStart}
      onIndexChange={handleIndexChange}
      onReorder={handleReorder}
      renderItem={renderReorderableItem}
      shouldUpdateActiveItem
    />
  );
}

interface ReorderableHandleRenderProps {
  onPressIn: () => void;
}

interface ReorderableHandleProps {
  children: (props: ReorderableHandleRenderProps) => ReactElement;
}

export function ReorderableHandle({
  children
}: ReorderableHandleProps): ReactElement {
  const drag = useReorderableDrag();

  return children({ onPressIn: drag });
}
