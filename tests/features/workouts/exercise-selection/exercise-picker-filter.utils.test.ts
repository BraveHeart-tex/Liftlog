import assert from 'node:assert/strict';
import { matchesExercisePickerFilters } from '@/src/features/workouts/exercise-selection/exercise-picker-filter.utils';
import { exerciseListItem } from '@/tests/support/factories';

test('matches only on the primary filter, ignoring equipment', () => {
  const barbell = exerciseListItem({ id: 'barbell', equipment: 'barbell' });
  const customDumbbell = exerciseListItem({
    id: 'custom-dumbbell',
    equipment: 'dumbbell',
    isCustom: 1
  });
  const recentIds = new Set(['barbell']);

  assert.equal(matchesExercisePickerFilters(barbell, 'all', recentIds), true);
  assert.equal(
    matchesExercisePickerFilters(barbell, 'recent', recentIds),
    true
  );
  assert.equal(
    matchesExercisePickerFilters(barbell, 'custom', recentIds),
    false
  );
  assert.equal(
    matchesExercisePickerFilters(customDumbbell, 'recent', recentIds),
    false
  );
  assert.equal(
    matchesExercisePickerFilters(customDumbbell, 'custom', recentIds),
    true
  );
});
