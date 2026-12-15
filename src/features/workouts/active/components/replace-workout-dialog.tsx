import { AlertDialog } from '@/src/components/ui/alert-dialog';
import { Button } from '@/src/components/ui/button';
import { View } from 'react-native';

interface ReplaceWorkoutDialogProps {
  isOpen: boolean;
  onClose: () => void;
  activeWorkoutName: string;
  templateName: string;
  onResume: () => void;
  onDiscardAndStart: () => void;
}

export function ReplaceWorkoutDialog({
  isOpen,
  onClose,
  activeWorkoutName,
  templateName,
  onResume,
  onDiscardAndStart
}: ReplaceWorkoutDialogProps) {
  return (
    <AlertDialog
      isOpen={isOpen}
      title="Replace active workout?"
      message={`Starting ${templateName} will discard ${activeWorkoutName}.`}
      onCancel={onClose}
    >
      <View className="gap-3">
        <Button variant="destructive" fullWidth onPress={onDiscardAndStart}>
          Discard and start
        </Button>
        <Button variant="secondary" fullWidth onPress={onResume}>
          Resume workout
        </Button>
        <Button variant="ghost" fullWidth onPress={onClose}>
          Cancel
        </Button>
      </View>
    </AlertDialog>
  );
}
