import { Easing } from 'react-native-reanimated';

export const MOTION_DURATION_MS = {
  pressIn: 120,
  pressOut: 100,
  menuEnterFade: 120,
  exit: 160,
  standard: 180
} as const;

// The ease-out curve every Fade and Exit timing shares (docs/motion.md#tokens).
export const MOTION_EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

interface MotionSpringConfig {
  mass: 1;
  stiffness: number;
  damping: number;
}

/**
 * Reanimated's physics form from a perceived duration `d` (seconds) and bounce
 * `b`: stiffness `(2π/d)²`, damping `4π(1 - b)/d`. The duration form re-solves
 * stiffness from the release velocity, so a fling would change the material.
 */
function springFromDuration(
  duration: number,
  bounce: number
): MotionSpringConfig {
  return {
    mass: 1,
    stiffness: ((2 * Math.PI) / duration) ** 2,
    damping: (4 * Math.PI * (1 - bounce)) / duration
  };
}

/** Spring tokens; docs/motion.md#tokens says where each one is used. */
export const MOTION_SPRING = {
  press: springFromDuration(0.15, 0.14),
  snappy: springFromDuration(0.35, 0.15),
  smooth: springFromDuration(0.45, 0),
  release: springFromDuration(0.4, 0.2),
  emphasized: springFromDuration(0.5, 0.3)
} as const;
