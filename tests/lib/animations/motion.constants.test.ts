import { MOTION_SPRING } from '@/src/lib/animations/motion.constants';

// Duration (s) and bounce from docs/motion.md#tokens, with the table's rounded
// configs. Catches a token whose material drifts from the spec.
const SPEC = {
  press: { d: 0.15, b: 0.14, stiffness: 1755, damping: 72 },
  snappy: { d: 0.35, b: 0.15, stiffness: 322, damping: 30.5 },
  smooth: { d: 0.45, b: 0, stiffness: 195, damping: 27.9 },
  release: { d: 0.4, b: 0.2, stiffness: 247, damping: 25.1 },
  emphasized: { d: 0.5, b: 0.3, stiffness: 158, damping: 17.6 }
} as const;

test('defines exactly the specified spring tokens', () => {
  expect(Object.keys(MOTION_SPRING).sort()).toEqual(Object.keys(SPEC).sort());
});

test.each(Object.entries(SPEC))(
  '%s converts its duration and bounce to physics form',
  (token, { d, b, stiffness, damping }) => {
    const config = MOTION_SPRING[token as keyof typeof MOTION_SPRING];

    expect(config.mass).toBe(1);
    expect(config.stiffness).toBeCloseTo(((2 * Math.PI) / d) ** 2, 6);
    expect(config.damping).toBeCloseTo((4 * Math.PI * (1 - b)) / d, 6);
    expect(Math.abs(config.stiffness - stiffness)).toBeLessThan(1);
    expect(Math.abs(config.damping - damping)).toBeLessThan(0.1);
  }
);
