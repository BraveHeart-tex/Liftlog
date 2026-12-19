import { useExerciseTrackActions } from '@/src/features/workouts/set-entry/hooks/use-exercise-track-actions';
import {
  createCompletedSet,
  updateCompletedSet
} from '@/src/features/workouts/set-entry/set-entry.repository';
import type { WorkoutExerciseWithSets } from '@/src/features/workouts/shared/workout-components.types';
import {
  triggerHapticCommit,
  triggerHapticSuccess
} from '@/src/lib/haptics/haptics';
import { setRow } from '@/tests/support/factories';
import { act, renderHook } from '@testing-library/react-native';

jest.mock('@/src/providers/database-provider', () => ({
  useDrizzle: () => ({})
}));
jest.mock('@/src/features/workouts/set-entry/set-entry.repository', () => ({
  createCompletedSet: jest.fn(),
  deleteCompletedSet: jest.fn(),
  updateCompletedSet: jest.fn()
}));
jest.mock('@/src/lib/haptics/haptics', () => ({
  triggerHapticCommit: jest.fn(),
  triggerHapticDestructive: jest.fn(),
  triggerHapticSuccess: jest.fn()
}));

const set = setRow();
const item = {
  workoutExercise: { id: set.workoutExerciseId },
  exercise: undefined,
  sets: [set]
} as unknown as WorkoutExerciseWithSets;

function renderActions() {
  return renderHook(() =>
    useExerciseTrackActions({
      item,
      editingSetId: null,
      setEditingSetId: jest.fn()
    })
  ).result;
}

beforeEach(() => {
  jest.clearAllMocks();
});

test('a personal record set plays only the success feedback', () => {
  jest
    .mocked(createCompletedSet)
    .mockReturnValue({ set, isNewPersonalRecord: true } as never);
  const result = renderActions();

  let returned: ReturnType<typeof result.current.addSet> | undefined;

  act(() => {
    returned = result.current.addSet({ order: 2, weightKg: 60, reps: 8 });
  });

  expect(returned).toEqual({ set, isNewPersonalRecord: true });
  expect(triggerHapticSuccess).toHaveBeenCalledTimes(1);
  expect(triggerHapticCommit).not.toHaveBeenCalled();
});

test('a set that is not a personal record plays the commit feedback', () => {
  jest
    .mocked(createCompletedSet)
    .mockReturnValue({ set, isNewPersonalRecord: false } as never);
  const result = renderActions();

  act(() => {
    result.current.addSet({ order: 2, weightKg: 40, reps: 8 });
  });

  expect(triggerHapticCommit).toHaveBeenCalledTimes(1);
  expect(triggerHapticSuccess).not.toHaveBeenCalled();
});

test('an edit that sets a personal record plays only the success feedback', () => {
  jest
    .mocked(updateCompletedSet)
    .mockReturnValue({ set, isNewPersonalRecord: true } as never);
  const result = renderActions();

  let returned: ReturnType<typeof result.current.updateSet> | undefined;

  act(() => {
    returned = result.current.updateSet({
      setId: set.id,
      weightKg: 70,
      reps: 8
    });
  });

  expect(returned).toEqual({ set, isNewPersonalRecord: true });
  expect(triggerHapticSuccess).toHaveBeenCalledTimes(1);
  expect(triggerHapticCommit).not.toHaveBeenCalled();
});
