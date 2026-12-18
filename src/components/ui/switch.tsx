import { useAppTheme } from '@/src/theme/app-theme-provider';
import { triggerHapticToggle } from '@/src/lib/haptics/haptics';
import {
  MOTION_DURATION_MS,
  MOTION_SPRING
} from '@/src/lib/animations/motion.constants';
import { useReducedMotion } from '@/src/lib/animations/use-reduced-motion.hook';
import { cn } from '@/src/lib/utils/cn.utils';
import { useEffect } from 'react';
import { Pressable, type PressableProps, type ViewStyle } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming
} from 'react-native-reanimated';

interface SwitchProps extends Omit<PressableProps, 'children'> {
  accessibilityLabel: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}

const thumbTranslateX = 24;

export function Switch({
  checked,
  onCheckedChange,
  disabled = false,
  className,
  accessibilityState,
  onPress,
  onPressIn,
  onPressOut,
  ...props
}: SwitchProps) {
  const { colors } = useAppTheme();
  const reduceMotion = useReducedMotion();
  // The thumb springs and the track color fades, so a quick second toggle
  // reverses the thumb mid-travel and the color never overshoots.
  const thumbProgress = useSharedValue(checked ? 1 : 0);
  const colorProgress = useSharedValue(checked ? 1 : 0);
  const pressProgress = useSharedValue(0);
  const thumbDepthStyle: ViewStyle = {
    shadowColor: colors.foreground,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.16,
    shadowRadius: 2,
    elevation: 2
  };

  useEffect(() => {
    const nextProgress = checked ? 1 : 0;

    thumbProgress.value = reduceMotion
      ? nextProgress
      : withSpring(nextProgress, MOTION_SPRING.snappy);
    colorProgress.value = reduceMotion
      ? nextProgress
      : withTiming(nextProgress, {
          duration: MOTION_DURATION_MS.standard
        });
  }, [checked, colorProgress, reduceMotion, thumbProgress]);

  const trackStyle = useAnimatedStyle(
    () => ({
      backgroundColor: interpolateColor(
        colorProgress.value,
        [0, 1],
        [colors.muted, colors.primary]
      )
    }),
    [colors.muted, colors.primary]
  );

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: thumbProgress.value * thumbTranslateX },
      { scale: 1 - pressProgress.value * 0.05 }
    ]
  }));

  const handlePress: PressableProps['onPress'] = event => {
    triggerHapticToggle(!checked, 'switch');
    onCheckedChange(!checked);
    onPress?.(event);
  };

  const handlePressIn: PressableProps['onPressIn'] = event => {
    pressProgress.value = reduceMotion ? 0 : withSpring(1, MOTION_SPRING.press);
    onPressIn?.(event);
  };

  const handlePressOut: PressableProps['onPressOut'] = event => {
    pressProgress.value = reduceMotion ? 0 : withSpring(0, MOTION_SPRING.press);
    onPressOut?.(event);
  };

  return (
    <Pressable
      {...props}
      accessibilityRole="switch"
      accessibilityState={{
        ...accessibilityState,
        checked,
        disabled: !!disabled
      }}
      className={cn(
        'h-12 w-16 items-center justify-center rounded-full',
        disabled && 'opacity-50',
        className
      )}
      disabled={disabled}
      onPress={handlePress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
    >
      <Animated.View className="h-8 w-14 rounded-full p-0.5" style={trackStyle}>
        <Animated.View
          className="border-border bg-primary-foreground h-7 w-7 rounded-full border"
          style={[thumbDepthStyle, thumbStyle]}
        />
      </Animated.View>
    </Pressable>
  );
}
