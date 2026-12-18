import { confirmDialog } from '@/src/components/ui/alert-dialog';
import { showSnackbar } from '@/src/components/ui/snackbar';
import type { Workout } from '@/src/db/schema';
import { useWorkoutDelete } from '@/src/features/workouts/active/hooks/use-workout-delete';
import { triggerHapticDestructive } from '@/src/lib/haptics/haptics';
import { useCallback } from 'react';

/** Asks for confirmation, then discards the workout in progress. */
export function useDiscardWorkout({
  id: workoutId,
  name: workoutName
}: Pick<Workout, 'id' | 'name'>) {
  const deleteWorkout = useWorkoutDelete();

  return useCallback(() => {
    void confirmDialog({
      title: 'Discard workout?',
      message: `"${workoutName}" and its logged exercises and sets will be permanently removed.`,
      confirmLabel: 'Discard',
      destructive: true
    }).then(confirmed => {
      if (!confirmed) {
        return;
      }

      try {
        const didDelete = deleteWorkout(workoutId);

        if (!didDelete) {
          showSnackbar({
            message: 'This workout may have already been discarded.',
            variant: 'warning'
          });

          return;
        }

        triggerHapticDestructive('active workout discard');
        showSnackbar({ message: 'Workout discarded.', variant: 'success' });
      } catch (error) {
        console.error('Failed to discard workout', error);
        showSnackbar({
          message: 'Could not discard workout. Please try again.',
          variant: 'danger'
        });
      }
    });
  }, [deleteWorkout, workoutId, workoutName]);
}
