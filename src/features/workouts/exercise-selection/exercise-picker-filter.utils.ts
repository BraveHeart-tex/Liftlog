import type { ExerciseListItem } from '@/src/features/exercises/exercise.repository';
import type { ExercisePickerPrimaryFilter } from '@/src/features/workouts/exercise-selection/components/exercise-picker-filter.types';

export function matchesExercisePickerFilters(
  exercise: ExerciseListItem,
  selectedFilter: ExercisePickerPrimaryFilter,
  recentExerciseIdSet: Set<ExerciseListItem['id']>
) {
  return (
    selectedFilter === 'all' ||
    (selectedFilter === 'recent'
      ? recentExerciseIdSet.has(exercise.id)
      : exercise.isCustom === 1)
  );
}
