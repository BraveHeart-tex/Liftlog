// Release projection for short-travel controls (docs/motion.md#gestures).
const SNACKBAR_PROJECTION_RATE = 0.99;
const RUBBER_BAND_RESISTANCE = 0.55;

/**
 * Where the snackbar's momentum would carry it, from its position (px) and
 * velocity (px/s); it dismisses when that lands nearer the dismiss target than
 * its resting place.
 */
export function shouldDismissSnackbarOnRelease(
  position: number,
  velocityY: number,
  dismissDistance: number
) {
  'worklet';

  const projected =
    position +
    ((velocityY / 1000) * SNACKBAR_PROJECTION_RATE) /
      (1 - SNACKBAR_PROJECTION_RATE);

  return projected > dismissDistance / 2;
}

/**
 * Follows a downward drag 1:1 and rubber-bands an upward drag past the resting
 * place, `size` being the snackbar's height.
 */
export function getSnackbarDragOffset(position: number, size: number) {
  'worklet';

  if (position >= 0) {
    return position;
  }

  const over = -position;

  return -(1 - 1 / ((over * RUBBER_BAND_RESISTANCE) / size + 1)) * size;
}
