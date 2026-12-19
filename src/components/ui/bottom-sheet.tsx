import {
  StyledBottomSheetBackdrop,
  StyledBottomSheetScrollView
} from '@/src/components/styled/bottom-sheet';
import {
  registerOpenSheet,
  useIsAnySheetOpen
} from '@/src/components/ui/bottom-sheet.store';
import { Text } from '@/src/components/ui/text';
import { cn } from '@/src/lib/utils/cn.utils';
import { MOTION_SPRING } from '@/src/lib/animations/motion.constants';
import { useReducedMotion } from '@/src/lib/animations/use-reduced-motion.hook';
import { useAppTheme } from '@/src/theme/app-theme-provider';
import {
  BottomSheetFooter,
  BottomSheetModal,
  BottomSheetView,
  type BottomSheetBackdropProps,
  type BottomSheetBackgroundProps,
  type BottomSheetFooterProps,
  type BottomSheetModalProps,
  useBottomSheetSpringConfigs
} from '@gorhom/bottom-sheet';
import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from 'react';
import { BackHandler, Keyboard, Platform, View } from 'react-native';
import type { PanGestureHandlerProps } from 'react-native-gesture-handler';
import { ReduceMotion } from 'react-native-reanimated';

interface BottomSheetRenderState {
  isContentReady: boolean;
}

type BottomSheetChildren =
  | ReactNode
  | ((state: BottomSheetRenderState) => ReactNode);

interface BottomSheetComponentProps {
  isOpen: boolean;
  onClose: () => void;
  snapPoints?: (string | number)[];
  enablePanDownToClose?: boolean;
  enableDynamicSizing?: boolean;
  maxDynamicContentSize?: number;
  wrapDynamicContent?: boolean;
  keyboardBehavior?: 'interactive' | 'extend' | 'fillParent';
  androidKeyboardInputMode?: 'adjustPan' | 'adjustResize';
  activeOffsetY?: PanGestureHandlerProps['activeOffsetY'];
  children: BottomSheetChildren;
  footer?: ReactNode;
  className?: string;
  enableContentPanningGesture?: boolean;
  stackBehavior?: NonNullable<BottomSheetModalProps['stackBehavior']>;
}

interface BottomSheetSectionProps {
  children: ReactNode;
  className?: string;
}

const DEFAULT_SNAP_POINTS = ['50%', '90%'];

// A spring config makes Gorhom settle with the release velocity on Android too,
// where its default is a velocity-blind timing. Clamping keeps the sheet from
// rising past its snap point and uncovering the screen beneath it.
const SHEET_SPRING = { ...MOTION_SPRING.release, overshootClamping: true };

const SheetBackground = memo(function SheetBackground({
  pointerEvents,
  style
}: BottomSheetBackgroundProps) {
  return (
    <View
      pointerEvents={pointerEvents}
      style={style}
      className="bg-card rounded-t-xl"
    />
  );
});

const SheetHandle = memo(function SheetHandle() {
  return (
    <View className="items-center pt-3 pb-1">
      <View className="bg-muted h-1.5 w-12 rounded-full" />
    </View>
  );
});

export function BottomSheet({
  isOpen,
  onClose,
  snapPoints,
  enablePanDownToClose = true,
  enableDynamicSizing = false,
  maxDynamicContentSize,
  wrapDynamicContent = true,
  keyboardBehavior = 'extend',
  androidKeyboardInputMode,
  activeOffsetY,
  children,
  footer,
  className,
  enableContentPanningGesture,
  stackBehavior = 'switch'
}: BottomSheetComponentProps) {
  const sheetRef = useRef<BottomSheetModal>(null);
  const [isContentReady, setIsContentReady] = useState(false);
  const { colors } = useAppTheme();
  const reduceMotion = useReducedMotion();
  const animationConfigs = useBottomSheetSpringConfigs(SHEET_SPRING);

  const resolvedAndroidKeyboardInputMode =
    androidKeyboardInputMode ??
    (Platform.OS === 'android' &&
    enableDynamicSizing &&
    keyboardBehavior === 'interactive'
      ? 'adjustPan'
      : 'adjustResize');

  const resolvedSnapPoints = useMemo(() => {
    if (enableDynamicSizing) {
      return snapPoints;
    }

    return snapPoints ?? DEFAULT_SNAP_POINTS;
  }, [enableDynamicSizing, snapPoints]);

  const handleDismiss = useCallback(() => {
    setIsContentReady(false);
    Keyboard.dismiss();
    onClose();
  }, [onClose]);

  const handleChange = useCallback((index: number) => {
    setIsContentReady(index >= 0);
  }, []);

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <StyledBottomSheetBackdrop
        {...props}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        opacity={0.75}
        pressBehavior="close"
        className="bg-background"
      />
    ),
    []
  );

  const renderFooter = useCallback(
    (props: BottomSheetFooterProps) => (
      <BottomSheetFooter {...props} style={{ backgroundColor: colors.card }}>
        {footer}
      </BottomSheetFooter>
    ),
    [colors.card, footer]
  );

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const unregisterSheet = registerOpenSheet();
    const backSubscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        sheetRef.current?.dismiss();

        return true;
      }
    );

    return () => {
      backSubscription.remove();
      unregisterSheet();
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      sheetRef.current?.present();

      return;
    }

    setIsContentReady(false);
    sheetRef.current?.dismiss();
  }, [isOpen]);

  const renderedChildren =
    typeof children === 'function' ? children({ isContentReady }) : children;

  return (
    <BottomSheetModal
      ref={sheetRef}
      android_keyboardInputMode={resolvedAndroidKeyboardInputMode}
      activeOffsetY={activeOffsetY}
      animationConfigs={animationConfigs}
      backdropComponent={renderBackdrop}
      backgroundComponent={SheetBackground}
      enableDynamicSizing={enableDynamicSizing}
      enableDismissOnClose
      enableBlurKeyboardOnGesture
      enablePanDownToClose={enablePanDownToClose}
      footerComponent={footer ? renderFooter : undefined}
      handleComponent={SheetHandle}
      index={0}
      keyboardBehavior={keyboardBehavior}
      keyboardBlurBehavior={'restore'}
      maxDynamicContentSize={maxDynamicContentSize}
      onChange={handleChange}
      onDismiss={handleDismiss}
      overrideReduceMotion={
        reduceMotion ? ReduceMotion.Always : ReduceMotion.Never
      }
      snapPoints={resolvedSnapPoints}
      stackBehavior={stackBehavior}
      enableContentPanningGesture={enableContentPanningGesture}
    >
      {enableDynamicSizing && wrapDynamicContent ? (
        <BottomSheetView className={className}>
          {renderedChildren}
        </BottomSheetView>
      ) : (
        renderedChildren
      )}
    </BottomSheetModal>
  );
}

// Gorhom has no modal flag: hide the app content behind any open sheet or dropdown
// menu from assistive technologies. Both portal outside this boundary.
// `collapsable={false}` keeps its native view: Fabric would otherwise add and drop the
// view as the props change, reattach every screen and crash in react-native-screens.
export function BottomSheetAccessibilityBoundary({
  children
}: {
  children: ReactNode;
}) {
  const isAnySheetOpen = useIsAnySheetOpen();

  return (
    <View
      className="flex-1"
      collapsable={false}
      accessibilityElementsHidden={isAnySheetOpen}
      importantForAccessibility={
        isAnySheetOpen ? 'no-hide-descendants' : 'auto'
      }
    >
      {children}
    </View>
  );
}

export function BottomSheetHeader({
  children,
  className
}: BottomSheetSectionProps) {
  return <View className={cn('px-4 pt-4 pb-2', className)}>{children}</View>;
}

export function BottomSheetTitle({
  children,
  className
}: BottomSheetSectionProps) {
  return (
    <Text variant="h3" className={className}>
      {children}
    </Text>
  );
}

export function BottomSheetDescription({
  children,
  className
}: BottomSheetSectionProps) {
  return (
    <Text variant="small" tone="muted" className={cn('mt-1', className)}>
      {children}
    </Text>
  );
}

export function BottomSheetContent({
  children,
  className
}: BottomSheetSectionProps) {
  return (
    <StyledBottomSheetScrollView
      contentContainerClassName={cn('px-4 pb-safe-offset-4', className)}
      showsVerticalScrollIndicator={false}
    >
      {children}
    </StyledBottomSheetScrollView>
  );
}

export function BottomSheetSafeContent({
  children,
  className
}: BottomSheetSectionProps) {
  return (
    <View className={cn('pb-safe-offset-2 px-4 pt-2', className)}>
      {children}
    </View>
  );
}

export function BottomSheetSafeFooter({
  children,
  className
}: BottomSheetSectionProps) {
  return (
    <View
      className={cn('pb-safe-offset-2 flex-row gap-3 px-4 pt-4', className)}
    >
      {children}
    </View>
  );
}
