import {
  formatWeight,
  type Attempt
} from '@/src/features/design-lab/attempt-board.data';
import {
  attemptBoardFonts,
  type AttemptBoardTheme
} from '@/src/features/design-lab/attempt-board.theme';
import { useReducedMotion } from '@/src/lib/animations/use-reduced-motion.hook';
import { selectionAsync } from 'expo-haptics';
import { MinusIcon, PlusIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  SlideInDown,
  SlideOutDown
} from 'react-native-reanimated';

interface ScrimProps {
  theme: AttemptBoardTheme;
  onDismiss: () => void;
  children: ReactNode;
  align: 'center' | 'bottom';
}

function Scrim({ theme, onDismiss, children, align }: ScrimProps) {
  const reduceMotion = useReducedMotion();

  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View
        entering={reduceMotion ? undefined : FadeIn.duration(160)}
        exiting={reduceMotion ? undefined : FadeOut.duration(140)}
        style={[StyleSheet.absoluteFill, { backgroundColor: theme.scrim }]}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onDismiss}
          accessibilityLabel="Close"
        />
      </Animated.View>
      <View
        pointerEvents="box-none"
        style={[
          StyleSheet.absoluteFill,
          align === 'center' ? styles.center : styles.bottom
        ]}
      >
        {children}
      </View>
    </View>
  );
}

interface PillButtonProps {
  label: string;
  onPress: () => void;
  theme: AttemptBoardTheme;
  variant: 'primary' | 'outline' | 'removal';
}

function PillButton({ label, onPress, theme, variant }: PillButtonProps) {
  const fill = variant === 'primary' ? theme.primaryFill : 'transparent';
  const color =
    variant === 'primary'
      ? theme.primaryText
      : variant === 'removal'
        ? theme.removal
        : theme.lit;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.pillButton,
        {
          backgroundColor: fill,
          borderColor:
            variant === 'outline' ? theme.controlBorder : 'transparent',
          opacity: pressed ? 0.72 : 1
        }
      ]}
    >
      <Text style={[styles.pillLabel, { color }]}>{label.toUpperCase()}</Text>
    </Pressable>
  );
}

interface FinishDialogProps {
  theme: AttemptBoardTheme;
  pendingCount: number;
  onCancel: () => void;
  onFinish: () => void;
}

export function FinishDialog({
  theme,
  pendingCount,
  onCancel,
  onFinish
}: FinishDialogProps) {
  const reduceMotion = useReducedMotion();
  const consequence =
    pendingCount === 0
      ? 'Every set is confirmed.'
      : `${pendingCount} unconfirmed ${pendingCount === 1 ? 'set' : 'sets'} will be removed.`;

  return (
    <Scrim theme={theme} onDismiss={onCancel} align="center">
      <Animated.View
        entering={reduceMotion ? undefined : FadeIn.duration(180)}
        accessibilityViewIsModal
        style={[
          styles.dialog,
          { backgroundColor: theme.surface, borderColor: theme.rule }
        ]}
      >
        <Text style={[styles.dialogTitle, { color: theme.lit }]}>
          FINISH WORKOUT?
        </Text>
        <Text style={[styles.dialogBody, { color: theme.meta }]}>
          {consequence}
        </Text>
        <View style={styles.row}>
          <PillButton
            label="Cancel"
            onPress={onCancel}
            theme={theme}
            variant="outline"
          />
          <PillButton
            label="Finish"
            onPress={onFinish}
            theme={theme}
            variant="primary"
          />
        </View>
      </Animated.View>
    </Scrim>
  );
}

interface StepperProps {
  label: string;
  value: string;
  onDecrement: () => void;
  onIncrement: () => void;
  theme: AttemptBoardTheme;
}

function Stepper({
  label,
  value,
  onDecrement,
  onIncrement,
  theme
}: StepperProps) {
  const step = (action: () => void) => () => {
    void selectionAsync();
    action();
  };

  return (
    <View style={styles.stepper}>
      <Text style={[styles.stepperLabel, { color: theme.meta }]}>{label}</Text>
      <View style={styles.stepperRow}>
        <Pressable
          onPress={step(onDecrement)}
          accessibilityRole="button"
          accessibilityLabel={`Decrease ${label}`}
          style={({ pressed }) => [
            styles.stepButton,
            { borderColor: theme.controlBorder, opacity: pressed ? 0.6 : 1 }
          ]}
        >
          <MinusIcon size={20} color={theme.lit} strokeWidth={2.25} />
        </Pressable>
        <Text
          style={[styles.stepperValue, { color: theme.lit }]}
          maxFontSizeMultiplier={1.25}
        >
          {value}
        </Text>
        <Pressable
          onPress={step(onIncrement)}
          accessibilityRole="button"
          accessibilityLabel={`Increase ${label}`}
          style={({ pressed }) => [
            styles.stepButton,
            { borderColor: theme.controlBorder, opacity: pressed ? 0.6 : 1 }
          ]}
        >
          <PlusIcon size={20} color={theme.lit} strokeWidth={2.25} />
        </Pressable>
      </View>
    </View>
  );
}

interface AttemptEditorProps {
  theme: AttemptBoardTheme;
  liftName: string;
  attemptNumber: number;
  attempt: Attempt;
  weightStep: number;
  onWeight: (weight: number) => void;
  onReps: (reps: number) => void;
  onRemove: () => void;
  onClose: () => void;
}

export function AttemptEditor({
  theme,
  liftName,
  attemptNumber,
  attempt,
  weightStep,
  onWeight,
  onReps,
  onRemove,
  onClose
}: AttemptEditorProps) {
  const reduceMotion = useReducedMotion();

  return (
    <Scrim theme={theme} onDismiss={onClose} align="bottom">
      <Animated.View
        entering={reduceMotion ? undefined : SlideInDown.duration(220)}
        exiting={reduceMotion ? undefined : SlideOutDown.duration(160)}
        accessibilityViewIsModal
        style={[
          styles.panel,
          { backgroundColor: theme.surface, borderColor: theme.rule }
        ]}
      >
        <View style={styles.panelHead}>
          <Text style={[styles.panelTitle, { color: theme.lit }]}>
            {liftName.toUpperCase()}
          </Text>
          <Text style={[styles.panelMeta, { color: theme.meta }]}>
            Attempt {attemptNumber}
          </Text>
        </View>
        <View style={styles.row}>
          <Stepper
            label="kg"
            value={formatWeight(attempt.weight)}
            onDecrement={() =>
              onWeight(Math.max(0, attempt.weight - weightStep))
            }
            onIncrement={() => onWeight(attempt.weight + weightStep)}
            theme={theme}
          />
          <Stepper
            label="Reps"
            value={String(attempt.reps)}
            onDecrement={() => onReps(Math.max(0, attempt.reps - 1))}
            onIncrement={() => onReps(attempt.reps + 1)}
            theme={theme}
          />
        </View>
        <View style={styles.row}>
          <PillButton
            label="Remove"
            onPress={onRemove}
            theme={theme}
            variant="removal"
          />
          <PillButton
            label="Done"
            onPress={onClose}
            theme={theme}
            variant="primary"
          />
        </View>
      </Animated.View>
    </Scrim>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center', padding: 28 },
  bottom: { justifyContent: 'flex-end' },
  dialog: {
    width: '100%',
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 24,
    gap: 10
  },
  dialogTitle: {
    fontFamily: attemptBoardFonts.extraBold,
    fontSize: 28,
    lineHeight: 30
  },
  dialogBody: { fontSize: 15, lineHeight: 21, marginBottom: 12 },
  row: { flexDirection: 'row', gap: 12 },
  pillButton: {
    flex: 1,
    height: 52,
    borderRadius: 26,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center'
  },
  pillLabel: {
    fontFamily: attemptBoardFonts.bold,
    fontSize: 18,
    lineHeight: 22,
    letterSpacing: 0.6
  },
  panel: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 40,
    gap: 18
  },
  panelHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline'
  },
  panelTitle: {
    fontFamily: attemptBoardFonts.extraBold,
    fontSize: 26,
    lineHeight: 28
  },
  panelMeta: { fontSize: 12, letterSpacing: 1, textTransform: 'uppercase' },
  stepper: { flex: 1, gap: 8 },
  stepperLabel: {
    fontSize: 11,
    letterSpacing: 1.1,
    textTransform: 'uppercase'
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  stepButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center'
  },
  stepperValue: {
    fontFamily: attemptBoardFonts.bold,
    fontSize: 34,
    lineHeight: 36
  }
});
