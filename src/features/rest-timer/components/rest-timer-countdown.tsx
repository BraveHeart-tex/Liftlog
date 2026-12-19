import { Text } from '@/src/components/ui/text';
import { subscribeToRestTimerCompletionBeats } from '@/src/features/rest-timer/rest-timer-completion-beats';
import { MOTION_SPRING } from '@/src/lib/animations/motion.constants';
import { cn } from '@/src/lib/utils/cn.utils';
import { formatTime } from '@/src/lib/utils/format-time.utils';
import { useReducedMotion } from '@/src/lib/animations/use-reduced-motion.hook';
import { useAppTheme } from '@/src/theme/app-theme-provider';
import { nativeFontSizes } from '@/src/theme/sizes';
import {
  Canvas,
  Circle,
  Group,
  Path,
  Skia,
  vec
} from '@shopify/react-native-skia';
import { useEffect, useMemo } from 'react';
import { View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming
} from 'react-native-reanimated';

interface RestTimerCountdownProps {
  status: 'running' | 'paused';
  secondsRemaining: number;
  activeDuration: number;
  /** Precise timestamp (ms since epoch) the timer will hit zero. Only meaningful while running. */
  endTime: number | null;
  /** Precise remaining ms captured at the moment the timer was paused. Only meaningful while paused. */
  pausedRemainingMs: number | null;
}

const CHART_SIZE = 286;
const STROKE_WIDTH = 14;
const RADIUS = 119;
const CENTER = CHART_SIZE / 2;
const RING_INSET = CENTER - RADIUS;
const START_ANGLE_DEGREES = -90;
const MAX_SWEEP_DEGREES = 359.9;
const COMPLETION_PULSE_SCALE = 1.04;
const COMPLETION_DIM_OPACITY = 0.6;
// Fade timing: 120 ms out, 150 ms in, on the shared ease-out curve.
const fadeEaseOut = Easing.bezier(0.23, 1, 0.32, 1);
const completionDimOut = { duration: 120, easing: fadeEaseOut };
const completionDimIn = { duration: 150, easing: fadeEaseOut };

function getProgressFromMs({
  remainingMs,
  totalMs
}: {
  remainingMs: number;
  totalMs: number;
}) {
  if (totalMs <= 0) {
    return 0;
  }

  return Math.min(Math.max(remainingMs / totalMs, 0), 1);
}

function getCurrentRemainingMs({
  status,
  endTime,
  pausedRemainingMs
}: {
  status: 'running' | 'paused';
  endTime: number | null;
  pausedRemainingMs: number | null;
}) {
  if (status === 'running') {
    return Math.max(0, (endTime ?? Date.now()) - Date.now());
  }

  return Math.max(0, pausedRemainingMs ?? 0);
}

export function RestTimerCountdown({
  status,
  secondsRemaining,
  activeDuration,
  endTime,
  pausedRemainingMs
}: RestTimerCountdownProps) {
  const { colors } = useAppTheme();
  const reduceMotion = useReducedMotion();
  const totalMs = activeDuration * 1000;
  const ringColor = status === 'paused' ? colors.accent : colors.info;

  const progressEnd = useSharedValue(
    getProgressFromMs({
      remainingMs: getCurrentRemainingMs({
        status,
        endTime,
        pausedRemainingMs
      }),
      totalMs
    })
  );

  useEffect(() => {
    const remainingMs = getCurrentRemainingMs({
      status,
      endTime,
      pausedRemainingMs
    });
    const currentProgress = getProgressFromMs({ remainingMs, totalMs });

    cancelAnimation(progressEnd);
    // Always re-anchor to the exact, precisely-known progress for right
    // now. Since this is computed from real ms (not a rounded whole
    // second), it can never drift or "rewind" no matter how fast status
    // is toggled, and it self-corrects on every effect run.
    progressEnd.value = currentProgress;

    if (!reduceMotion && status === 'running' && remainingMs > 0) {
      progressEnd.value = withTiming(0, {
        duration: remainingMs,
        easing: Easing.linear
      });
    }

    return () => {
      cancelAnimation(progressEnd);
    };

    // secondsRemaining intentionally excluded: it's a rounded display
    // value that ticks every ~second and shouldn't restart the animation.
  }, [status, endTime, pausedRemainingMs, totalMs, progressEnd, reduceMotion]);

  useEffect(() => {
    if (!reduceMotion) {
      return;
    }

    progressEnd.value = getProgressFromMs({
      remainingMs: getCurrentRemainingMs({
        status,
        endTime,
        pausedRemainingMs
      }),
      totalMs
    });
  }, [
    endTime,
    pausedRemainingMs,
    progressEnd,
    reduceMotion,
    secondsRemaining,
    status,
    totalMs
  ]);

  const chartScale = useSharedValue(1);
  const ringOpacity = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) {
      cancelAnimation(chartScale);
      cancelAnimation(ringOpacity);
      chartScale.set(1);
      ringOpacity.set(1);

      return;
    }

    return subscribeToRestTimerCompletionBeats(beat => {
      if (beat === 'pulse') {
        chartScale.set(
          withSpring(COMPLETION_PULSE_SCALE, MOTION_SPRING.emphasized)
        );

        return;
      }

      // The pulse turns back with the first impact rather than waiting for the
      // emphasized spring to settle; the retarget keeps its current velocity.
      chartScale.set(withSpring(1, MOTION_SPRING.smooth));
      ringOpacity.set(
        withSequence(
          withTiming(COMPLETION_DIM_OPACITY, completionDimOut),
          withTiming(1, completionDimIn)
        )
      );
    });
  }, [chartScale, reduceMotion, ringOpacity]);

  // The ring scales inside Skia; a View transform over the canvas lags it.
  const ringTransform = useDerivedValue(() => [{ scale: chartScale.get() }]);
  const labelStyle = useAnimatedStyle(() => ({
    transform: [{ scale: chartScale.get() }]
  }));

  const progressPath = useMemo(() => {
    const path = Skia.Path.Make();

    path.addArc(
      {
        x: RING_INSET,
        y: RING_INSET,
        width: RADIUS * 2,
        height: RADIUS * 2
      },
      START_ANGLE_DEGREES,
      MAX_SWEEP_DEGREES
    );

    return path;
  }, []);

  return (
    <View className="items-center">
      <View
        className="items-center justify-center"
        style={{ width: CHART_SIZE, height: CHART_SIZE }}
      >
        <View
          className="absolute"
          style={{ width: CHART_SIZE, height: CHART_SIZE }}
        >
          <Canvas style={{ width: CHART_SIZE, height: CHART_SIZE }}>
            <Group
              opacity={ringOpacity}
              origin={vec(CENTER, CENTER)}
              transform={ringTransform}
            >
              <Circle
                cx={CENTER}
                cy={CENTER}
                r={RADIUS}
                color={colors.border}
                style="stroke"
                strokeWidth={STROKE_WIDTH}
              />
              <Path
                path={progressPath}
                color={ringColor}
                style="stroke"
                strokeWidth={STROKE_WIDTH}
                strokeCap="round"
                start={0}
                end={progressEnd}
              />
            </Group>
          </Canvas>
        </View>

        <Animated.View
          className="w-55 items-center gap-1 px-2"
          style={labelStyle}
        >
          <Text
            variant="caption"
            weight="bold"
            className={cn(
              'tracking-wider',
              status === 'paused' ? 'text-primary-text' : 'text-info'
            )}
          >
            {status === 'paused' ? 'PAUSED' : 'RESTING'}
          </Text>

          <Text
            variant="h2"
            weight="semiBold"
            className="text-foreground text-center tracking-[-0.04em]"
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.72}
            style={{
              fontSize: nativeFontSizes.restTimerDisplay,
              fontVariant: ['tabular-nums']
            }}
          >
            {formatTime(secondsRemaining)}
          </Text>

          <Text
            variant="small"
            weight="medium"
            className="text-secondary-foreground text-center"
            style={{ fontVariant: ['tabular-nums'] }}
          >
            of {formatTime(activeDuration)}
          </Text>
        </Animated.View>
      </View>
    </View>
  );
}
