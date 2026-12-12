import { AndroidHaptics } from 'expo-haptics';
import { triggerHapticSelection } from '@/src/lib/haptics/haptics';

export function triggerSegmentSelectionHaptics() {
  triggerHapticSelection('segment selection', AndroidHaptics.Segment_Tick);
}
