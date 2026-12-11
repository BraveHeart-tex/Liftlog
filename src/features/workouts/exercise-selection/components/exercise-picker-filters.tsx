import { StyledGestureScrollView } from '@/src/components/styled/scroll-view';
import { ChoiceChip } from '@/src/components/ui/chip';
import type { IconComponent } from '@/src/components/ui/icon';
import { Icon } from '@/src/components/ui/icon';
import { useReducedMotion } from '@/src/lib/animations/use-reduced-motion.hook';
import type { ExercisePickerPrimaryFilter } from '@/src/features/workouts/exercise-selection/components/exercise-picker-filter.types';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentRef
} from 'react';
import { View } from 'react-native';

type ExercisePickerFilter = ExercisePickerPrimaryFilter;

interface ExercisePickerFilterOption {
  label: string;
  value: ExercisePickerFilter;
  icon?: IconComponent;
}

interface ExercisePickerFiltersProps {
  selectedFilter: ExercisePickerFilter;
  setSelectedFilter: (filter: ExercisePickerFilter) => void;
}

export function ExercisePickerFilters({
  selectedFilter,
  setSelectedFilter
}: ExercisePickerFiltersProps) {
  const reduceMotion = useReducedMotion();
  const filterScrollRef =
    useRef<ComponentRef<typeof StyledGestureScrollView>>(null);
  const filterLayoutsRef = useRef<
    Partial<Record<ExercisePickerFilter, { x: number; width: number }>>
  >({});
  const [filterViewportWidth, setFilterViewportWidth] = useState(0);
  const [filterLayoutVersion, setFilterLayoutVersion] = useState(0);
  const leadingFilters: ExercisePickerFilterOption[] = [
    { label: 'All', value: 'all' },
    { label: 'Recent', value: 'recent' },
    { label: 'Custom', value: 'custom' }
  ];

  const renderFilter = (filter: ExercisePickerFilterOption) => {
    const isSelected = filter.value === selectedFilter;

    return (
      <View
        key={filter.value}
        onLayout={event => {
          const nextLayout = event.nativeEvent.layout;
          const previousLayout = filterLayoutsRef.current[filter.value];

          filterLayoutsRef.current[filter.value] = nextLayout;

          if (
            previousLayout?.x !== nextLayout.x ||
            previousLayout?.width !== nextLayout.width
          ) {
            setFilterLayoutVersion(version => version + 1);
          }
        }}
      >
        <ChoiceChip
          selected={isSelected}
          onPress={() => setSelectedFilter(filter.value)}
          leftIcon={
            filter.icon ? (
              <Icon
                as={filter.icon}
                size="sm"
                tone={isSelected ? 'primaryForeground' : 'mutedForeground'}
              />
            ) : undefined
          }
        >
          {filter.label}
        </ChoiceChip>
      </View>
    );
  };

  const scrollFilterIntoView = useCallback(
    (filter: ExercisePickerFilter) => {
      const filterItemLayout = filterLayoutsRef.current[filter];

      if (!filterItemLayout || filterViewportWidth === 0) {
        return;
      }

      const centeredX =
        filterItemLayout.x +
        filterItemLayout.width / 2 -
        filterViewportWidth / 2;

      filterScrollRef.current?.scrollTo({
        x: Math.max(0, centeredX),
        animated: !reduceMotion
      });
    },
    [filterViewportWidth, reduceMotion]
  );

  useEffect(() => {
    const animationFrame = requestAnimationFrame(() => {
      scrollFilterIntoView(selectedFilter);
    });

    return () => {
      cancelAnimationFrame(animationFrame);
    };
  }, [filterLayoutVersion, selectedFilter, scrollFilterIntoView]);

  return (
    <StyledGestureScrollView
      ref={filterScrollRef}
      horizontal
      showsHorizontalScrollIndicator={false}
      showsVerticalScrollIndicator={false}
      className="mt-4"
      contentContainerClassName="gap-2 pr-4"
      keyboardShouldPersistTaps="handled"
      nestedScrollEnabled
      onLayout={event => {
        setFilterViewportWidth(event.nativeEvent.layout.width);
      }}
    >
      {leadingFilters.map(renderFilter)}
    </StyledGestureScrollView>
  );
}
