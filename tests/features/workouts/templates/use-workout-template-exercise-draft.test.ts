import type { WorkoutTemplate, WorkoutTemplateExercise } from '@/src/db/schema';
import { useWorkoutTemplateExerciseDraft } from '@/src/features/workouts/templates/hooks/use-workout-template-exercise-draft';
import { exerciseListItem } from '@/tests/support/factories';
import { act, renderHook } from '@testing-library/react-native';

jest.mock('@/src/providers/database-provider', () => ({
  useDrizzle: () => ({})
}));

const template: WorkoutTemplate = {
  id: 'template-1',
  name: 'Push',
  sourceWorkoutId: null,
  createdAt: 1,
  updatedAt: 1
};
const pushUp = exerciseListItem({ id: 'exercise-1', name: 'Push-up' });
const dip = exerciseListItem({ id: 'exercise-2', name: 'Dip' });
const pullUp = exerciseListItem({ id: 'exercise-3', name: 'Pull-up' });
const templateExerciseRows: WorkoutTemplateExercise[] = [
  {
    id: 'template-exercise-1',
    templateId: template.id,
    exerciseId: pushUp.id,
    order: 0,
    supersetId: null
  },
  {
    id: 'template-exercise-2',
    templateId: template.id,
    exerciseId: dip.id,
    order: 1,
    supersetId: null
  }
];
const exerciseById = new Map([pushUp, dip, pullUp].map(e => [e.id, e]));

function renderDraft() {
  const result = renderHook(() =>
    useWorkoutTemplateExerciseDraft({
      template,
      templateExerciseRows,
      exerciseById
    })
  );

  act(() => result.result.current.start());

  return result;
}

const reversedRows = [
  { id: 'template-exercise-2', supersetId: null },
  { id: 'template-exercise-1', supersetId: null }
];
const savedRows = [
  { id: 'template-exercise-1', supersetId: null },
  { id: 'template-exercise-2', supersetId: null }
];

// Catches the template exercise editor subtitle losing its unsaved change count.
describe('useWorkoutTemplateExerciseDraft change count', () => {
  it('counts each edit to the draft', () => {
    const { result } = renderDraft();

    expect(result.current.changeCount).toBe(0);

    act(() => result.current.changeRows(reversedRows));
    act(() => result.current.addExercises([pullUp]));
    act(() => result.current.removeExercise('template-exercise-1'));

    expect(result.current.changeCount).toBe(3);
    expect(result.current.hasChanges).toBe(true);
  });

  it('ignores edits that leave the draft as it was', () => {
    const { result } = renderDraft();

    act(() => result.current.changeRows(savedRows));
    act(() => result.current.addExercises([pushUp]));

    expect(result.current.changeCount).toBe(0);
  });

  it('resets when the draft returns to the saved order', () => {
    const { result } = renderDraft();

    act(() => result.current.changeRows(reversedRows));
    act(() => result.current.changeRows(savedRows));

    expect(result.current.changeCount).toBe(0);
    expect(result.current.hasChanges).toBe(false);
  });

  it('resets on discard and restart', () => {
    const { result } = renderDraft();

    act(() => result.current.changeRows(reversedRows));
    act(() => result.current.discard());

    expect(result.current.changeCount).toBe(0);

    act(() => result.current.start());

    expect(result.current.changeCount).toBe(0);
  });
});
