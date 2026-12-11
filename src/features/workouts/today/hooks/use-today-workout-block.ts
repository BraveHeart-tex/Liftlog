import { useDrizzle } from '@/src/providers/database-provider';
import {
  getWorkoutHistoryDetailRowsQuery,
  mapWorkoutHistoryDetailRows
} from '@/src/features/workouts/history/history.repository';
import { resolveTrackingType } from '@/src/features/progress/tracking.domain';
import { useSettings } from '@/src/features/settings/hooks/use-settings';
import { formatCompletedSets } from '@/src/features/workouts/shared/set-display.utils';
import { useLiveWithFallback } from '@/src/lib/db/use-live-with-fallback.hook';
import { useMemo } from 'react';

interface TodayWorkoutBlockExercise {
  id: string;
  name: string;
  setSummary: string | undefined;
}

export function useTodayWorkoutBlock(workoutId: string) {
  const db = useDrizzle();
  const { weightUnit } = useSettings();
  const result = useLiveWithFallback(
    getWorkoutHistoryDetailRowsQuery(db, workoutId),
    [db, workoutId]
  );

  const exercises = useMemo<TodayWorkoutBlockExercise[]>(() => {
    const { workoutExerciseRows, exerciseById, setsByWorkoutExerciseId } =
      mapWorkoutHistoryDetailRows(result.data);

    return workoutExerciseRows.map(workoutExercise => {
      const exercise = exerciseById.get(workoutExercise.exerciseId);

      return {
        id: workoutExercise.id,
        name: exercise?.name ?? 'Exercise',
        setSummary: formatCompletedSets(
          setsByWorkoutExerciseId.get(workoutExercise.id) ?? [],
          weightUnit,
          resolveTrackingType(exercise?.trackingType)
        )
      };
    });
  }, [result.data, weightUnit]);

  return { exercises };
}
