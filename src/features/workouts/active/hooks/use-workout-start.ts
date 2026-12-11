import { useDrizzle } from '@/src/providers/database-provider';
import { showSnackbar } from '@/src/components/ui/snackbar';
import type { WorkoutTemplate } from '@/src/db/schema';
import {
  createWorkout,
  getActiveWorkoutSummaryQuery
} from '@/src/features/workouts/active/active.repository';
import {
  createWorkoutFromTemplate,
  deleteWorkoutTemplate,
  updateWorkoutTemplateName
} from '@/src/features/workouts/templates/workout-template.repository';
import { useLiveWithFallback } from '@/src/lib/db/use-live-with-fallback.hook';
import { triggerHapticMedium } from '@/src/lib/haptics/haptics';
import { formatWorkoutName } from '@/src/features/workouts/shared/workout-display.utils';
import { useCallback } from 'react';

export function useWorkoutStart() {
  const db = useDrizzle();
  const activeWorkoutResult = useLiveWithFallback(
    getActiveWorkoutSummaryQuery(db),
    [db]
  );

  const activeWorkoutSummary = activeWorkoutResult.data[0];
  const activeWorkout = activeWorkoutSummary
    ? {
        ...activeWorkoutSummary.workout,
        exerciseCount: activeWorkoutSummary.exerciseCount,
        completedSetCount: activeWorkoutSummary.completedSetCount
      }
    : undefined;

  const startWorkout = useCallback(() => {
    try {
      createWorkout(db, {
        name: formatWorkoutName(new Date()),
        status: 'in_progress'
      });
      triggerHapticMedium('workout creation');

      return true;
    } catch (error) {
      console.error('Failed to start workout', error);
      showSnackbar({
        message: 'Could not start workout. Please try again.',
        variant: 'danger'
      });

      return false;
    }
  }, [db]);

  const startWorkoutFromTemplate = useCallback(
    (templateId: WorkoutTemplate['id']) => {
      try {
        const createdWorkout = createWorkoutFromTemplate(db, {
          templateId
        });

        if (!createdWorkout) {
          showSnackbar({
            message: 'This template is no longer available.',
            variant: 'warning'
          });

          return false;
        }

        triggerHapticMedium('workout creation');

        return true;
      } catch (error) {
        console.error('Failed to start workout from template', error);
        showSnackbar({
          message: 'Could not start workout. Please try again.',
          variant: 'danger'
        });

        return false;
      }
    },
    [db]
  );

  const renameTemplate = useCallback(
    (templateId: WorkoutTemplate['id'], name: string) =>
      updateWorkoutTemplateName(db, { id: templateId, name }),
    [db]
  );

  const removeTemplate = useCallback(
    (templateId: WorkoutTemplate['id']) =>
      deleteWorkoutTemplate(db, templateId),
    [db]
  );

  return {
    activeWorkout,
    startWorkout,
    startWorkoutFromTemplate,
    renameTemplate,
    removeTemplate
  };
}
