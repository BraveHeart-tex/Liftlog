import { useSyncExternalStore } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useReducedMotion as useReanimatedReducedMotion } from 'react-native-reanimated';

type Subscription = ReturnType<typeof AccessibilityInfo.addEventListener>;

// Latest value the system reported while the app runs; undefined until it changes.
let reportedReduceMotion: boolean | undefined;
let subscription: Subscription | undefined;
const listeners = new Set<() => void>();

function handleReduceMotionChanged(enabled: boolean) {
  reportedReduceMotion = enabled;
  listeners.forEach(listener => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  subscription ??= AccessibilityInfo.addEventListener(
    'reduceMotionChanged',
    handleReduceMotionChanged
  );

  return () => {
    listeners.delete(listener);

    if (listeners.size === 0) {
      subscription?.remove();
      subscription = undefined;
    }
  };
}

function getReportedReduceMotion() {
  return reportedReduceMotion;
}

/**
 * Shared reduced-motion policy for motion that is not owned by Reanimated.
 * Seeds from Reanimated's launch-time value, then follows the system's
 * `reduceMotionChanged` event so changes apply while the app is running.
 */
export function useReducedMotion(): boolean {
  const launchReduceMotion = useReanimatedReducedMotion() ?? false;
  const reported = useSyncExternalStore(subscribe, getReportedReduceMotion);

  return reported ?? launchReduceMotion;
}
