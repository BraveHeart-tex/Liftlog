import { triggerHapticStart } from '@/src/lib/haptics/haptics';

export function triggerWorkoutEditModeHaptics() {
  triggerHapticStart('workout edit mode');
}
