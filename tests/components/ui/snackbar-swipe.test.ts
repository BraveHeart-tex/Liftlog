import {
  getSnackbarDragOffset,
  shouldDismissSnackbarOnRelease
} from '@/src/components/ui/snackbar-swipe';

// Snackbar height (56) plus the 24 px dismiss offset.
const DISMISS_DISTANCE = 80;
const SNACKBAR_HEIGHT = 56;

// Catches a release decision that reads distance or raw velocity alone instead
// of where the momentum would carry the snackbar (docs/motion.md#gestures).
describe('shouldDismissSnackbarOnRelease', () => {
  test('dismisses a fast short flick', () => {
    expect(shouldDismissSnackbarOnRelease(12, 900, DISMISS_DISTANCE)).toBe(
      true
    );
  });

  test('returns a slow drag that stops', () => {
    expect(shouldDismissSnackbarOnRelease(30, 0, DISMISS_DISTANCE)).toBe(false);
    expect(shouldDismissSnackbarOnRelease(30, 50, DISMISS_DISTANCE)).toBe(
      false
    );
  });

  test('returns an upward drag', () => {
    expect(shouldDismissSnackbarOnRelease(-40, -300, DISMISS_DISTANCE)).toBe(
      false
    );
  });

  test('returns a downward drag flicked back up', () => {
    expect(shouldDismissSnackbarOnRelease(60, -600, DISMISS_DISTANCE)).toBe(
      false
    );
  });
});

describe('getSnackbarDragOffset', () => {
  test('tracks a downward drag 1:1', () => {
    expect(getSnackbarDragOffset(42, SNACKBAR_HEIGHT)).toBe(42);
  });

  test('stretches an upward drag with resistance below the snackbar height', () => {
    const offset = getSnackbarDragOffset(-40, SNACKBAR_HEIGHT);

    expect(offset).toBeLessThan(0);
    expect(offset).toBeGreaterThan(-40);
    expect(getSnackbarDragOffset(-10_000, SNACKBAR_HEIGHT)).toBeGreaterThan(
      -SNACKBAR_HEIGHT
    );
  });
});
