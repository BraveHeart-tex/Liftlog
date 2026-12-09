import {
  formatSet,
  formatSetDelta,
  formatWeight,
  type Attempt,
  type PastSet
} from '@/src/features/design-lab/attempt-board.data';
import {
  attemptBoardFonts,
  type AttemptBoardTheme
} from '@/src/features/design-lab/attempt-board.theme';
import { useReducedMotion } from '@/src/lib/animations/use-reduced-motion.hook';
import { ImpactFeedbackStyle, impactAsync, selectionAsync } from 'expo-haptics';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming
} from 'react-native-reanimated';

const LAMP_SIZE = 18;
const LAMP_TARGET = 56;
const GLOW_REST = 0.32;

interface SetRowProps {
  attempt: Attempt;
  number: number;
  last: PastSet | undefined;
  liftName: string;
  theme: AttemptBoardTheme;
  onToggle: () => void;
  onEdit: () => void;
}

export function SetRow({
  attempt,
  number,
  last,
  liftName,
  theme,
  onToggle,
  onEdit
}: SetRowProps) {
  const reduceMotion = useReducedMotion();
  const lit = useSharedValue(attempt.confirmed ? 1 : 0);
  const glow = useSharedValue(attempt.confirmed ? GLOW_REST : 0);
  const press = useSharedValue(0);
  const delta = attempt.confirmed ? formatSetDelta(attempt, last) : null;

  useEffect(() => {
    const target = attempt.confirmed ? 1 : 0;

    if (reduceMotion) {
      lit.value = target;
      glow.value = target ? GLOW_REST : 0;

      return;
    }

    // The lamp warms up fast and settles; it switches off a little slower.
    lit.value = withTiming(target, {
      duration: target ? 110 : 180,
      easing: Easing.out(Easing.cubic)
    });
    glow.value = target
      ? withSequence(
          withTiming(0.9, { duration: 110, easing: Easing.out(Easing.quad) }),
          withTiming(GLOW_REST, {
            duration: 520,
            easing: Easing.out(Easing.cubic)
          })
        )
      : withTiming(0, { duration: 160 });
  }, [attempt.confirmed, glow, lit, reduceMotion]);

  const numberStyle = useAnimatedStyle(() => ({
    color: interpolateColor(lit.value, [0, 1], [theme.dimLarge, theme.lit])
  }));
  const lampStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      lit.value,
      [0, 1],
      [theme.background, theme.lamp]
    ),
    borderColor: interpolateColor(
      lit.value,
      [0, 1],
      [theme.dimLarge, theme.lamp]
    ),
    transform: [{ scale: (0.86 + lit.value * 0.14) * (1 - press.value * 0.12) }]
  }));
  const glowStyle = useAnimatedStyle(() => ({ opacity: glow.value }));

  const handleToggle = () => {
    if (attempt.confirmed) {
      void selectionAsync();
    } else {
      void impactAsync(ImpactFeedbackStyle.Rigid);
    }

    onToggle();
  };

  const setPress = (value: number) => {
    press.value = reduceMotion ? value : withTiming(value, { duration: 100 });
  };

  return (
    <View style={styles.row}>
      <Text style={[styles.number, { color: theme.meta }]}>{number}</Text>
      <Pressable
        onPress={onEdit}
        accessibilityRole="button"
        accessibilityLabel={`Edit set ${number}, ${attempt.weight} kg for ${attempt.reps}`}
        style={({ pressed }) => [styles.values, { opacity: pressed ? 0.6 : 1 }]}
      >
        <Animated.Text
          style={[styles.weight, numberStyle]}
          maxFontSizeMultiplier={1.25}
        >
          {formatWeight(attempt.weight)}
        </Animated.Text>
        <Animated.Text
          style={[styles.times, numberStyle]}
          maxFontSizeMultiplier={1.25}
        >
          ×
        </Animated.Text>
        <Animated.Text
          style={[styles.reps, numberStyle]}
          maxFontSizeMultiplier={1.25}
        >
          {attempt.reps}
        </Animated.Text>
      </Pressable>
      <View style={styles.last}>
        <Text style={[styles.lastValue, { color: theme.dimSmall }]}>
          {last ? formatSet(last) : '-'}
        </Text>
        {delta ? (
          <Text style={[styles.delta, { color: theme.meta }]}>{delta}</Text>
        ) : null}
      </View>
      <Pressable
        onPress={handleToggle}
        onPressIn={() => setPress(1)}
        onPressOut={() => setPress(0)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: attempt.confirmed }}
        accessibilityLabel={`${liftName}, set ${number}`}
        style={styles.lampTarget}
      >
        {theme.lampGlow ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.lamp,
              styles.bloom,
              {
                backgroundColor: theme.lampGlow,
                boxShadow: `0 0 18px 7px ${theme.lampGlow}`
              },
              glowStyle
            ]}
          />
        ) : null}
        <Animated.View style={[styles.lamp, styles.lampBorder, lampStyle]} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 68
  },
  number: {
    width: 24,
    fontSize: 13,
    fontVariant: ['tabular-nums']
  },
  values: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    paddingVertical: 10
  },
  weight: {
    fontFamily: attemptBoardFonts.bold,
    fontSize: 36,
    lineHeight: 44
  },
  times: {
    fontFamily: attemptBoardFonts.semiBold,
    fontSize: 20,
    lineHeight: 26
  },
  reps: {
    fontFamily: attemptBoardFonts.bold,
    fontSize: 28,
    lineHeight: 34
  },
  last: {
    alignItems: 'flex-end',
    minWidth: 72,
    paddingRight: 4
  },
  lastValue: {
    fontSize: 14,
    lineHeight: 18,
    fontVariant: ['tabular-nums']
  },
  delta: {
    fontSize: 12,
    lineHeight: 16,
    fontVariant: ['tabular-nums']
  },
  lampTarget: {
    width: LAMP_TARGET,
    height: LAMP_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -12
  },
  lamp: {
    width: LAMP_SIZE,
    height: LAMP_SIZE,
    borderRadius: LAMP_SIZE / 2
  },
  lampBorder: {
    borderWidth: 1.5
  },
  bloom: {
    position: 'absolute'
  }
});
