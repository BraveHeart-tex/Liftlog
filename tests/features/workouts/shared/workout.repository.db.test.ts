import {
  exercises,
  sets,
  workoutExercises,
  workouts,
  workoutTemplates
} from '@/src/db/schema';
import {
  ActiveWorkoutExerciseDraftConflictError,
  createHistoricalWorkoutDraft,
  createWorkout,
  deleteWorkout,
  repeatWorkout,
  saveActiveWorkoutExerciseDraft,
  type ActiveWorkoutExerciseDraftRow,
  type StagedCustomExercise
} from '@/src/features/workouts/shared/workout.repository';
import { createWorkoutFromTemplate } from '@/src/features/workouts/templates/workout-template.repository';
import {
  applicationUpdateExclusion,
  WorkoutCreationBlockedError
} from '@/src/features/app-updates/update-exclusion';
import assert from 'node:assert/strict';
import {
  closeTestDatabases,
  createMigratedTestDatabase
} from '@/tests/support/db';
import {
  exerciseListItem,
  seedTrackedExercise,
  setRow
} from '@/tests/support/factories';

afterEach(closeTestDatabases);

test('a failing SQLite call surfaces the original error object', async () => {
  const { db, nodeClient } = await createMigratedTestDatabase();
  const sqliteError = new Error('disk I/O error');
  jest.spyOn(nodeClient, 'prepareSync').mockImplementation(() => {
    throw sqliteError;
  });

  let thrown: unknown;

  try {
    deleteWorkout(db, 'workout-1');
  } catch (error) {
    thrown = error;
  }

  expect(thrown).toBe(sqliteError);
});

test('active workout creation paths honor update exclusion', async () => {
  const { db } = await createMigratedTestDatabase();

  try {
    db.insert(exercises)
      .values({
        id: 'guard-exercise',
        name: 'Guard Exercise',
        normalizedName: 'guard exercise',
        trackingType: 'reps'
      })
      .run();
    db.insert(workoutTemplates)
      .values({ id: 'guard-template', name: 'Guard Template' })
      .run();

    applicationUpdateExclusion.hydrate(true);

    assert.throws(
      () =>
        createWorkout(db, {
          name: 'Blank',
          status: 'in_progress',
          startedAt: 1
        }),
      WorkoutCreationBlockedError
    );
    assert.throws(
      () => createWorkoutFromTemplate(db, { templateId: 'guard-template' }),
      WorkoutCreationBlockedError
    );
    assert.throws(
      () =>
        repeatWorkout(db, {
          sourceWorkout: { name: 'Repeat' },
          sourceWorkoutExercises: []
        }),
      WorkoutCreationBlockedError
    );

    assert.doesNotThrow(() => createHistoricalWorkoutDraft(db, '2026-09-07'));
    assert.equal(db.select().from(workouts).all().length, 1);
  } finally {
    applicationUpdateExclusion.hydrate(false);
  }
});

describe('saveActiveWorkoutExerciseDraft', () => {
  async function createActiveWorkout() {
    const { db, nodeClient } = await createMigratedTestDatabase();
    seedTrackedExercise(db);
    db.insert(exercises)
      .values({
        id: 'exercise-2',
        name: 'Pull-up',
        normalizedName: 'pull-up',
        trackingType: 'reps',
        createdAt: 1
      })
      .run();
    db.insert(workoutExercises)
      .values({
        id: 'workout-exercise-2',
        workoutId: 'workout-1',
        exerciseId: 'exercise-2',
        order: 1
      })
      .run();
    db.insert(sets)
      .values([
        setRow({ weightKg: null }),
        setRow({
          id: 'set-2',
          workoutExerciseId: 'workout-exercise-2',
          reps: 5,
          weightKg: null
        })
      ])
      .run();

    const readGraph = () => ({
      exercises: db.select().from(exercises).orderBy(exercises.id).all(),
      workouts: db.select().from(workouts).orderBy(workouts.id).all(),
      workoutExercises: db
        .select()
        .from(workoutExercises)
        .orderBy(workoutExercises.order)
        .all(),
      sets: db.select().from(sets).orderBy(sets.id).all()
    });
    const baselineRows = readGraph().workoutExercises;
    const saveDraft = (
      rows: ActiveWorkoutExerciseDraftRow[],
      stagedCustomExercises: StagedCustomExercise[] = []
    ) =>
      saveActiveWorkoutExerciseDraft(db, {
        workoutId: 'workout-1',
        baselineRows,
        rows,
        stagedCustomExercises
      });

    return { baselineRows, nodeClient, readGraph, saveDraft };
  }

  test('rejects a stale draft and preserves a competing persisted reorder', async () => {
    const { baselineRows, readGraph, saveDraft } = await createActiveWorkout();
    const [first, second] = baselineRows;

    saveDraft([second, first]);
    const competingGraph = readGraph();
    expect(competingGraph.workoutExercises.map(row => row.id)).toEqual([
      second.id,
      first.id
    ]);

    expect(() => saveDraft([first])).toThrow(
      ActiveWorkoutExerciseDraftConflictError
    );
    expect(readGraph()).toEqual(competingGraph);
  });

  test('keeps logged Sets attached to retained workout exercises after a reorder', async () => {
    const { baselineRows, readGraph, saveDraft } = await createActiveWorkout();
    const [first, second] = baselineRows;
    const before = readGraph();

    saveDraft([second, first]);

    const after = readGraph();
    expect(after.workoutExercises).toEqual([
      { ...second, order: 0 },
      { ...first, order: 1 }
    ]);
    expect(after.sets).toEqual(before.sets);
  });

  test('rolls back the staged Exercise and the workout graph when a child update fails', async () => {
    const { baselineRows, nodeClient, readGraph, saveDraft } =
      await createActiveWorkout();
    const [, second] = baselineRows;
    const before = readGraph();
    const stagedExercise = {
      ...exerciseListItem({
        id: 'staged-exercise',
        name: 'Chin-up',
        isCustom: 1
      }),
      normalizedName: 'chin-up'
    };
    nodeClient.execSync(`
      CREATE TRIGGER reject_retained_workout_exercise_update
      BEFORE UPDATE ON workout_exercises
      WHEN OLD.id = 'workout-exercise-2'
        AND EXISTS (SELECT 1 FROM workout_exercises WHERE id = 'workout-exercise-3')
      BEGIN
        SELECT RAISE(ABORT, 'retained workout exercise update failed');
      END;
    `);

    expect(() =>
      saveDraft(
        [
          second,
          {
            id: 'workout-exercise-3',
            exerciseId: stagedExercise.id,
            supersetId: null
          }
        ],
        [stagedExercise]
      )
    ).toThrow('retained workout exercise update failed');
    expect(readGraph()).toEqual(before);
  });
});
