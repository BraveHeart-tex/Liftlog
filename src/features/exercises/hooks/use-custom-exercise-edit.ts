import { useDrizzle } from '@/src/providers/database-provider';
import { getExerciseByIdQuery } from '@/src/features/exercises/exercise.repository';
import { useLiveWithFallback } from '@/src/lib/db/use-live-with-fallback.hook';

export function useCustomExerciseEdit(exerciseId: string | undefined) {
  const db = useDrizzle();
  const resolvedExerciseId = exerciseId ?? '';
  const exerciseResult = useLiveWithFallback(
    getExerciseByIdQuery(db, resolvedExerciseId),
    [db, resolvedExerciseId],
    { operation: 'exercise.getById' }
  );
  const exercise = exerciseResult.data[0];

  return {
    exercise,
    isLoading: Boolean(exerciseId) && !exerciseResult.isLive
  };
}
