import { useDrizzle } from '@/src/providers/database-provider';
import type { WorkoutTemplate } from '@/src/db/schema';
import { useRestTimerStore } from '@/src/features/rest-timer/rest-timer.store';
import {
  createWorkoutFromTemplate,
  deleteWorkoutTemplate,
  getWorkoutTemplateDetailRowsQuery,
  mapWorkoutTemplateDetailRows,
  updateWorkoutTemplateName
} from '@/src/features/workouts/templates/workout-template.repository';
import { getActiveWorkoutQuery } from '@/src/features/workouts/active/active.repository';
import { useLiveWithFallback } from '@/src/lib/db/use-live-with-fallback.hook';
import { triggerHapticMedium } from '@/src/lib/haptics/haptics';
import { router, type Href } from 'expo-router';
import { useCallback, useMemo } from 'react';

const todayRoute: Href = '/(tabs)/workout';

export function useWorkoutTemplateDetail(templateId: string | undefined) {
  const db = useDrizzle();
  const resolvedTemplateId = templateId ?? '';

  const templateDetailResult = useLiveWithFallback(
    getWorkoutTemplateDetailRowsQuery(db, resolvedTemplateId),
    [db, resolvedTemplateId],
    {
      deferInitialRead: true,
      waitForInteractions: true
    }
  );
  const { template, templateExerciseRows, exerciseById } = useMemo(
    () => mapWorkoutTemplateDetailRows(templateDetailResult.data),
    [templateDetailResult.data]
  );

  const activeWorkoutResult = useLiveWithFallback(
    getActiveWorkoutQuery(db),
    [db],
    {
      deferInitialRead: true,
      waitForInteractions: true
    }
  );
  const activeWorkout = activeWorkoutResult.data[0];

  const startWorkoutFromTemplate = useCallback(() => {
    if (!template) {
      return;
    }

    const createdWorkout = createWorkoutFromTemplate(db, {
      templateId: template.id
    });

    if (createdWorkout) {
      triggerHapticMedium('workout creation');
      router.dismissTo(todayRoute);
    }
  }, [db, template]);

  const discardActiveWorkoutAndStartTemplate = useCallback(() => {
    if (!activeWorkout || !template) {
      return;
    }

    const createdWorkout = createWorkoutFromTemplate(db, {
      templateId: template.id,
      discardWorkoutId: activeWorkout.id
    });

    if (createdWorkout) {
      triggerHapticMedium('workout replacement');
      useRestTimerStore.getState().cancelForWorkout(activeWorkout.id);
      router.dismissTo(todayRoute);
    }
  }, [activeWorkout, db, template]);

  const resumeWorkout = useCallback(() => {
    router.dismissTo(todayRoute);
  }, []);

  const renameTemplate = useCallback(
    (nextTemplateId: WorkoutTemplate['id'], name: string) =>
      updateWorkoutTemplateName(db, { id: nextTemplateId, name }),
    [db]
  );

  const removeTemplate = useCallback(
    (nextTemplateId: WorkoutTemplate['id']) =>
      deleteWorkoutTemplate(db, nextTemplateId),
    [db]
  );

  return {
    activeWorkout,
    template,
    templateExerciseRows,
    exerciseById,
    startWorkoutFromTemplate,
    discardActiveWorkoutAndStartTemplate,
    resumeWorkout,
    renameTemplate,
    removeTemplate,
    isLoading: Boolean(templateId) && !templateDetailResult.isLive,
    isLoadingExercises: Boolean(templateId) && !templateDetailResult.isLive
  };
}
