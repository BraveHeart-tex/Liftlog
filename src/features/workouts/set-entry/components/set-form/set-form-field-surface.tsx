import {
  getSetFormToneColor,
  getSetFormToneRange
} from '@/src/features/workouts/set-entry/components/set-form/set-form.utils';
import { MOTION_DURATION_MS } from '@/src/lib/animations/motion.constants';
import { useReducedMotion } from '@/src/lib/animations/use-reduced-motion.hook';
import { cn } from '@/src/lib/utils/cn.utils';
import { useEffect, useRef, type ReactNode } from 'react';
import Animated, {
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming
} from 'react-native-reanimated';

export type SetFormFieldTone = 'neutral' | 'valid' | 'committed' | 'error';

export interface SetFormFieldColors {
  background: [string, string, string, string];
  border: [string, string, string, string];
}

const toneFade = {
  duration: MOTION_DURATION_MS.standard,
  easing: Easing.bezier(0.23, 1, 0.32, 1)
};

// Fades from the color on screen straight to the new tone's colors, so a
// change between non-adjacent tones never passes through the ones between,
// and a tone change mid-fade turns around from where it is.
function useToneSurfaceStyle(
  colors: SetFormFieldColors,
  tone: SetFormFieldTone
) {
  const reduceMotion = useReducedMotion();
  const initialColor = getSetFormToneColor(colors, tone);
  const range = useSharedValue(getSetFormToneRange(initialColor, colors, tone));
  const progress = useSharedValue(1);
  const shownRef = useRef({ colors, tone });

  useEffect(() => {
    const target = getSetFormToneColor(colors, tone);

    if (reduceMotion) {
      range.set(getSetFormToneRange(target, colors, tone));
      progress.set(1);
      shownRef.current = { colors, tone };

      return;
    }

    if (shownRef.current.colors === colors && shownRef.current.tone === tone) {
      return;
    }

    const current = range.get();
    const currentProgress = progress.get();

    shownRef.current = { colors, tone };
    range.set(
      getSetFormToneRange(
        {
          background: interpolateColor(
            currentProgress,
            [0, 1],
            current.background
          ),
          border: interpolateColor(currentProgress, [0, 1], current.border)
        },
        colors,
        tone
      )
    );
    progress.set(0);
    progress.set(withTiming(1, toneFade));
  }, [colors, progress, range, reduceMotion, tone]);

  return useAnimatedStyle(() => {
    const { background, border } = range.get();

    return {
      backgroundColor: interpolateColor(progress.get(), [0, 1], background),
      borderColor: interpolateColor(progress.get(), [0, 1], border)
    };
  });
}

interface SetFormFieldSurfaceProps {
  children: ReactNode;
  className?: string;
  colors: SetFormFieldColors;
  tone: SetFormFieldTone;
}

export function SetFormFieldSurface({
  children,
  className,
  colors,
  tone
}: SetFormFieldSurfaceProps) {
  const animatedStyle = useToneSurfaceStyle(colors, tone);

  return (
    <Animated.View
      className={cn('min-h-12 rounded-lg border', className)}
      style={animatedStyle}
    >
      {children}
    </Animated.View>
  );
}

interface SetFormSaveSurfaceProps {
  children: ReactNode;
  colors: SetFormFieldColors;
  tone: SetFormFieldTone;
}

export function SetFormSaveSurface({
  children,
  colors,
  tone
}: SetFormSaveSurfaceProps) {
  const animatedStyle = useToneSurfaceStyle(colors, tone);

  return (
    <Animated.View
      className="h-12 w-12 rounded-lg border"
      style={animatedStyle}
    >
      {children}
    </Animated.View>
  );
}
