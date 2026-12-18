// Adapted from React Native Reusables' dropdown-menu (reactnativereusables.com),
// trimmed to the parts the app uses. Each part renders a project component through
// `asChild`, so NativeWind styles stay in project code.
import { registerOpenSheet } from '@/src/components/ui/bottom-sheet.store';
import {
  MOTION_DURATION_MS,
  MOTION_SPRING
} from '@/src/lib/animations/motion.constants';
import { useReducedMotion } from '@/src/lib/animations/use-reduced-motion.hook';
import { cn } from '@/src/lib/utils/cn.utils';
import {
  Content as DropdownMenuPrimitiveContent,
  Item as DropdownMenuPrimitiveItem,
  Overlay as DropdownMenuPrimitiveOverlay,
  Portal as DropdownMenuPrimitivePortal,
  Root as DropdownMenuPrimitiveRoot,
  Separator as DropdownMenuPrimitiveSeparator,
  Trigger as DropdownMenuPrimitiveTrigger,
  useRootContext as useDropdownMenuRootContext
} from '@rn-primitives/dropdown-menu';
import {
  Fragment,
  useEffect,
  useLayoutEffect,
  type ComponentProps,
  type ReactElement,
  type ReactNode
} from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type EntryExitAnimationFunction
} from 'react-native-reanimated';
import { FullWindowOverlay as NativeFullWindowOverlay } from 'react-native-screens';

// The menu grows out of its trigger on the `snappy` spring: it scales from the
// corner nearest the trigger while its opacity fades, and leaves faster than it
// arrives.
const MENU_EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const MENU_ENTER_SCALE = 0.94;
const MENU_EXIT_SCALE = 0.97;
const MENU_ENTER_OFFSET_Y = -6;

const FullWindowOverlay =
  Platform.OS === 'ios' ? NativeFullWindowOverlay : Fragment;

const menuExiting: EntryExitAnimationFunction = () => {
  'worklet';

  const config = { duration: MOTION_DURATION_MS.exit, easing: MENU_EASE_OUT };

  return {
    initialValues: { opacity: 1, transform: [{ scale: 1 }] },
    animations: {
      opacity: withTiming(0, config),
      transform: [{ scale: withTiming(MENU_EXIT_SCALE, config) }]
    }
  };
};

const scrimEntering = FadeIn.duration(MOTION_DURATION_MS.standard).easing(
  MENU_EASE_OUT
);
const scrimExiting = FadeOut.duration(MOTION_DURATION_MS.exit).easing(
  MENU_EASE_OUT
);

export const DropdownMenu = DropdownMenuPrimitiveRoot;

export function DropdownMenuTrigger({ children }: { children: ReactElement }) {
  return (
    <DropdownMenuPrimitiveTrigger asChild>
      {children}
    </DropdownMenuPrimitiveTrigger>
  );
}

type DropdownMenuContentProps = Pick<
  ComponentProps<typeof DropdownMenuPrimitiveContent>,
  'align' | 'side' | 'sideOffset' | 'insets'
> & {
  children: ReactNode;
  className?: string;
};

type MenuSurfaceProps = ComponentProps<typeof Animated.View> & {
  transformOrigin: string;
};

// Rendered inside the portal, so it mounts fresh on every open. The primitive
// renders it off screen until it has measured it, so the enter animation waits
// for the first positioned frame. `Content` passes its position, layout and
// accessibility props through `asChild`.
function MenuSurface({
  children,
  className,
  style,
  transformOrigin,
  ...props
}: MenuSurfaceProps) {
  const reduceMotion = useReducedMotion();
  const { contentLayout, triggerPosition } = useDropdownMenuRootContext();
  const isPositioned = Boolean(contentLayout && triggerPosition);
  const progress = useSharedValue(0);
  const opacity = useSharedValue(0);

  // `aria-modal` reaches iOS only: an open menu hides the app content from
  // assistive technologies through the boundary that open sheets use. The root
  // `PortalHost` renders outside it.
  useEffect(() => registerOpenSheet(), []);

  useLayoutEffect(() => {
    if (!isPositioned) {
      return;
    }

    progress.set(reduceMotion ? 1 : withSpring(1, MOTION_SPRING.snappy));
    opacity.set(
      reduceMotion
        ? 1
        : withTiming(1, {
            duration: MOTION_DURATION_MS.standard,
            easing: MENU_EASE_OUT
          })
    );
  }, [isPositioned, opacity, progress, reduceMotion]);

  const animatedStyle = useAnimatedStyle(() => {
    const value = progress.get();

    return {
      opacity: opacity.get(),
      transform: [
        { translateY: (1 - value) * MENU_ENTER_OFFSET_Y },
        { scale: MENU_ENTER_SCALE + (1 - MENU_ENTER_SCALE) * value }
      ]
    };
  });

  return (
    <Animated.View
      {...props}
      className={className}
      exiting={reduceMotion ? undefined : menuExiting}
      onStartShouldSetResponder={() => true}
      style={[style, { transformOrigin }, animatedStyle]}
    >
      {children}
    </Animated.View>
  );
}

export function DropdownMenuContent({
  children,
  className,
  align = 'end',
  side = 'bottom',
  sideOffset = 4,
  insets
}: DropdownMenuContentProps) {
  const reduceMotion = useReducedMotion();
  const transformOrigin = `${side === 'top' ? 'bottom' : 'top'} ${
    align === 'start' ? 'left' : align === 'center' ? 'center' : 'right'
  }`;

  return (
    <DropdownMenuPrimitivePortal>
      <FullWindowOverlay>
        <DropdownMenuPrimitiveOverlay style={StyleSheet.absoluteFill}>
          <Animated.View
            pointerEvents="none"
            className="bg-background/60 absolute inset-0"
            entering={reduceMotion ? undefined : scrimEntering}
            exiting={reduceMotion ? undefined : scrimExiting}
          />
          <DropdownMenuPrimitiveContent
            asChild
            align={align}
            side={side}
            sideOffset={sideOffset}
            insets={insets}
          >
            <MenuSurface
              className={cn(
                'border-border bg-popover rounded-xl border shadow-xl',
                className
              )}
              transformOrigin={transformOrigin}
            >
              <View className="overflow-hidden rounded-xl py-1.5">
                {children}
              </View>
            </MenuSurface>
          </DropdownMenuPrimitiveContent>
        </DropdownMenuPrimitiveOverlay>
      </FullWindowOverlay>
    </DropdownMenuPrimitivePortal>
  );
}

type DropdownMenuItemProps = {
  children: ReactNode;
  className?: string;
  disabled?: boolean;
  onPress: () => void;
  textValue: string;
};

export function DropdownMenuItem({
  children,
  className,
  disabled = false,
  onPress,
  textValue
}: DropdownMenuItemProps) {
  return (
    <DropdownMenuPrimitiveItem
      asChild
      disabled={disabled}
      textValue={textValue}
      onPress={onPress}
    >
      <Pressable
        accessibilityRole="menuitem"
        className={cn(
          'active:bg-muted h-12 flex-row items-center justify-between gap-3 px-4',
          disabled && 'opacity-50',
          className
        )}
      >
        {children}
      </Pressable>
    </DropdownMenuPrimitiveItem>
  );
}

export function DropdownMenuSeparator({ className }: { className?: string }) {
  return (
    <DropdownMenuPrimitiveSeparator asChild>
      <View className={cn('bg-border h-px', className)} />
    </DropdownMenuPrimitiveSeparator>
  );
}
