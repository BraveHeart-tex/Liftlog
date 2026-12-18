import { MOTION_SPRING } from '@/src/lib/animations/motion.constants';
import { useReducedMotion } from '@/src/lib/animations/use-reduced-motion.hook';
import { cn } from '@/src/lib/utils/cn.utils';
import {
  useEffect,
  type ComponentPropsWithoutRef,
  type ReactNode
} from 'react';
import { Pressable, type GestureResponderEvent } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withSpring
} from 'react-native-reanimated';

type NativePressableProps = Omit<
  ComponentPropsWithoutRef<typeof Pressable>,
  'className' | 'children'
>;

export interface PressableSurfaceProps extends NativePressableProps {
  children: ReactNode;
  containerClassName?: string;
  className?: string;
  pressedScale?: number;
}

const DEFAULT_PRESSED_SCALE = 0.97;

// The spring retargets from the current scale and velocity, so a release
// mid-press returns to rest from wherever the press reached.
function usePressScale(pressedScale: number) {
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) {
      cancelAnimation(scale);
      scale.set(1);
    }
  }, [reduceMotion, scale]);

  const animateScale = (toValue: number) => {
    scale.set(reduceMotion ? 1 : withSpring(toValue, MOTION_SPRING.press));
  };

  const scaleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }]
  }));

  return {
    scaleStyle,
    scaleIn: () => {
      animateScale(pressedScale);
    },
    scaleOut: () => {
      animateScale(1);
    }
  };
}

export function PressableSurface({
  children,
  containerClassName,
  className,
  disabled = false,
  pressedScale = DEFAULT_PRESSED_SCALE,
  accessibilityRole = 'button',
  accessibilityState,
  onPressIn,
  onPressOut,
  ...props
}: PressableSurfaceProps) {
  const isDisabled = Boolean(disabled);
  const { scaleStyle, scaleIn, scaleOut } = usePressScale(pressedScale);

  const handlePressIn = (event: GestureResponderEvent) => {
    if (isDisabled) {
      return;
    }

    scaleIn();
    onPressIn?.(event);
  };

  const handlePressOut = (event: GestureResponderEvent) => {
    scaleOut();
    onPressOut?.(event);
  };

  return (
    <Animated.View className={containerClassName} style={scaleStyle}>
      <Pressable
        accessibilityRole={accessibilityRole}
        accessibilityState={{ ...accessibilityState, disabled: isDisabled }}
        className={cn(
          'active:opacity-80',
          className,
          isDisabled && 'opacity-50'
        )}
        disabled={isDisabled}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        {...props}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}
