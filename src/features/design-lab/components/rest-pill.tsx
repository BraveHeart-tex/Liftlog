import { formatClock } from '@/src/features/design-lab/attempt-board.data';
import {
  attemptBoardFonts,
  type AttemptBoardTheme
} from '@/src/features/design-lab/attempt-board.theme';
import type { RestState } from '@/src/features/design-lab/design-lab-provider';
import { useReducedMotion } from '@/src/lib/animations/use-reduced-motion.hook';
import { ImpactFeedbackStyle, impactAsync } from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming
} from 'react-native-reanimated';

interface RestPillProps {
  theme: AttemptBoardTheme;
  // The rest this screen would start; a running rest shows its own values.
  durationSeconds: number;
  liftName: string;
  rest: RestState;
  onStart: () => void;
  onCancel: () => void;
}

export function RestPill({
  theme,
  durationSeconds,
  liftName,
  rest,
  onStart,
  onCancel
}: RestPillProps) {
  const reduceMotion = useReducedMotion();
  const [now, setNow] = useState(() => Date.now());
  const flash = useSharedValue(0);
  const seenCompletions = useRef(rest.completions);
  const running = rest.deadline !== null;
  const remaining =
    rest.deadline === null ? durationSeconds : (rest.deadline - now) / 1000;

  useEffect(() => {
    if (rest.deadline === null) {
      return;
    }

    setNow(Date.now());
    const interval = setInterval(() => setNow(Date.now()), 250);

    return () => clearInterval(interval);
  }, [rest.deadline]);

  useEffect(() => {
    if (rest.completions === seenCompletions.current) {
      return;
    }

    seenCompletions.current = rest.completions;
    flash.value = reduceMotion
      ? 0
      : withSequence(
          withTiming(1, { duration: 120, easing: Easing.out(Easing.quad) }),
          withTiming(0, { duration: 900, easing: Easing.out(Easing.cubic) })
        );
  }, [flash, reduceMotion, rest.completions]);

  const flashStyle = useAnimatedStyle(() => ({ opacity: flash.value }));

  const handlePress = () => {
    void impactAsync(ImpactFeedbackStyle.Light);

    if (running) {
      onCancel();
    } else {
      onStart();
    }
  };

  return (
    <Pressable
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={
        running
          ? `Rest, ${formatClock(remaining)} left. Tap to cancel.`
          : `Start ${formatClock(durationSeconds)} rest for ${liftName}`
      }
      style={({ pressed }) => [
        styles.pill,
        {
          borderColor: running ? theme.lit : theme.controlBorder,
          opacity: pressed ? 0.75 : 1
        }
      ]}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          styles.flash,
          { backgroundColor: theme.lamp },
          flashStyle
        ]}
      />
      <Text
        maxFontSizeMultiplier={1.25}
        style={[styles.clock, { color: running ? theme.lit : theme.meta }]}
      >
        {formatClock(remaining)}
      </Text>
      <View>
        <Text style={[styles.label, { color: theme.meta }]}>
          {running ? 'RESTING' : 'REST'}
        </Text>
        <Text style={[styles.sub, { color: theme.dimSmall }]} numberOfLines={1}>
          {running ? rest.liftName : liftName}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    flex: 1,
    height: 56,
    borderRadius: 28,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    overflow: 'hidden',
    paddingHorizontal: 16
  },
  flash: {
    borderRadius: 28
  },
  clock: {
    fontFamily: attemptBoardFonts.bold,
    fontSize: 28,
    lineHeight: 30
  },
  label: {
    fontFamily: attemptBoardFonts.semiBold,
    fontSize: 14,
    lineHeight: 16,
    letterSpacing: 0.8
  },
  sub: {
    fontSize: 11,
    lineHeight: 14,
    maxWidth: 140
  }
});
