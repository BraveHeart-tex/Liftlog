import {
  AndroidHaptics,
  ImpactFeedbackStyle,
  NotificationFeedbackType,
  impactAsync,
  notificationAsync,
  performAndroidHapticsAsync,
  selectionAsync
} from 'expo-haptics';
import { Platform } from 'react-native';

// Vocabulary and rules: docs/motion.md#haptics.
const SELECTION_TICK_INTERVAL_MS = 40;

let lastSelectionTickAt = Number.NEGATIVE_INFINITY;

function reportHapticFailure(operation: string, error: unknown) {
  console.error(`Failed to trigger ${operation} haptics`, error);
}

function runHaptic(operation: string, trigger: () => Promise<void>) {
  void trigger().catch(error => reportHapticFailure(operation, error));
}

function runPlatformHaptic(
  operation: string,
  android: AndroidHaptics,
  ios: () => Promise<void>
) {
  if (Platform.OS === 'android') {
    runHaptic(operation, () => performAndroidHapticsAsync(android));

    return;
  }

  runHaptic(operation, ios);
}

/** Segment, chart point or reorder slot; `frequent` while scrubbing. */
export function triggerHapticSelection(
  operation = 'selection',
  { frequent = false }: { frequent?: boolean } = {}
) {
  const now = Date.now();

  if (now - lastSelectionTickAt < SELECTION_TICK_INTERVAL_MS) {
    return;
  }

  lastSelectionTickAt = now;
  runPlatformHaptic(
    operation,
    frequent
      ? AndroidHaptics.Segment_Frequent_Tick
      : AndroidHaptics.Segment_Tick,
    selectionAsync
  );
}

export function triggerHapticToggle(checked: boolean, operation = 'toggle') {
  runPlatformHaptic(
    operation,
    checked ? AndroidHaptics.Toggle_On : AndroidHaptics.Toggle_Off,
    selectionAsync
  );
}

export function triggerHapticThreshold(operation = 'gesture threshold') {
  runPlatformHaptic(operation, AndroidHaptics.Context_Click, () =>
    impactAsync(ImpactFeedbackStyle.Rigid)
  );
}

export function triggerHapticDragStart(operation = 'drag start') {
  runPlatformHaptic(operation, AndroidHaptics.Drag_Start, () =>
    impactAsync(ImpactFeedbackStyle.Medium)
  );
}

export function triggerHapticDragEnd(operation = 'drag end') {
  runPlatformHaptic(operation, AndroidHaptics.Gesture_End, () =>
    impactAsync(ImpactFeedbackStyle.Light)
  );
}

/** Set commit, exercise added. */
export function triggerHapticCommit(operation = 'commit') {
  runPlatformHaptic(operation, AndroidHaptics.Confirm, () =>
    impactAsync(ImpactFeedbackStyle.Light)
  );
}

/** Personal record, workout finished, save. */
export function triggerHapticSuccess(operation = 'success') {
  runPlatformHaptic(operation, AndroidHaptics.Confirm, () =>
    notificationAsync(NotificationFeedbackType.Success)
  );
}

/** Destructive action confirmed, discard. */
export function triggerHapticDestructive(operation = 'destructive') {
  runPlatformHaptic(operation, AndroidHaptics.Reject, () =>
    notificationAsync(NotificationFeedbackType.Warning)
  );
}

/** Start workout, enter edit mode. */
export function triggerHapticStart(operation = 'start') {
  runPlatformHaptic(operation, AndroidHaptics.Long_Press, () =>
    impactAsync(ImpactFeedbackStyle.Medium)
  );
}

/**
 * Rest timer completion: drives the vibration motor on both platforms so it is
 * felt in a pocket. Follow with `triggerHapticAlarmPulse` at 200 and 400 ms.
 */
export function triggerHapticAlarm(operation = 'alarm') {
  runHaptic(operation, () =>
    notificationAsync(NotificationFeedbackType.Warning)
  );
}

export function triggerHapticAlarmPulse(operation = 'alarm pulse') {
  runHaptic(operation, () => impactAsync(ImpactFeedbackStyle.Heavy));
}
