import assert from 'node:assert/strict';
import { matchesExerciseSearch } from '@/src/features/exercises/exercise-display.utils';
import { exerciseListItem } from '@/tests/support/factories';

test('exercise search matches names, not equipment', () => {
  const benchPress = exerciseListItem({
    name: 'Bench Press',
    equipment: 'barbell'
  });
  const barbellRow = exerciseListItem({
    name: 'Barbell Row',
    equipment: 'barbell'
  });

  assert.equal(matchesExerciseSearch(benchPress, 'barbell'), false);
  assert.equal(matchesExerciseSearch(barbellRow, 'barbell'), true);
  assert.equal(matchesExerciseSearch(benchPress, 'bench'), true);
});
