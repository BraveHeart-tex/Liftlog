import {
  appMeta,
  exercises,
  healthStepDays,
  personalRecords,
  workoutTemplateExercises,
  workoutTemplates
} from '@/src/db/schema';
import {
  createBackupSnapshot,
  replaceBackupData
} from '@/src/features/backup/backup.repository';
import { applicationUpdateExclusion } from '@/src/features/app-updates/update-exclusion';
import { BackupValidationError } from '@/src/features/backup/backup.codec';
import { SETTINGS_KEYS } from '@/src/features/settings/settings.repository';
import {
  closeTestDatabases,
  createMigratedTestDatabase
} from '@/tests/support/db';
import {
  createBackup,
  createStepDay,
  createTrackedSet,
  exerciseListItem,
  seedTrackedExercise,
  setRow,
  workoutRow
} from '@/tests/support/factories';

afterEach(closeTestDatabases);

const createdAt = '2026-09-05T12:00:00.000Z';

function backupExercise(suffix: string) {
  return {
    ...exerciseListItem(),
    id: `exercise-${suffix}`,
    name: `Lift ${suffix}`,
    normalizedName: `lift ${suffix}`
  };
}

test('a Backup snapshot exports user-owned data and settings in v2 order', async () => {
  const { db } = await createMigratedTestDatabase();
  seedTrackedExercise(db);
  createTrackedSet(db, 'set-1', 10, 0);
  db.insert(appMeta)
    .values({
      key: SETTINGS_KEYS.restTimerNotificationsEnabled,
      value: 'true'
    })
    .onConflictDoUpdate({ target: appMeta.key, set: { value: 'true' } })
    .run();

  const snapshot = createBackupSnapshot(db, '1.0.0', 'dark', createdAt);

  const { data: _data, ...envelope } = snapshot;
  const { data: _expectedData, ...expectedEnvelope } = createBackup();
  expect(envelope).toEqual(expectedEnvelope);
  expect(Object.keys(snapshot.data)).toEqual([
    'exercises',
    'workouts',
    'workoutExercises',
    'sets',
    'workoutTemplates',
    'workoutTemplateExercises',
    'settings',
    'themePreference'
  ]);
  expect(snapshot.data.exercises.map(row => row.id)).toEqual(['exercise-1']);
  expect(snapshot.data.workouts.map(row => row.id)).toEqual(['workout-1']);
  expect(snapshot.data.workoutExercises.map(row => row.id)).toEqual([
    'workout-exercise-1'
  ]);
  expect(snapshot.data.sets.map(row => row.id)).toEqual(['set-1']);
  expect(snapshot.data.sets[0]).not.toHaveProperty('rpe');
  expect(snapshot.data.settings.restTimerNotificationsEnabled).toBe(true);
  expect(snapshot.data.themePreference).toBe('dark');
});

test('replace-all restores a Backup snapshot into another database', async () => {
  applicationUpdateExclusion.hydrate(false);
  const source = await createMigratedTestDatabase();
  seedTrackedExercise(source.db);
  createTrackedSet(source.db, 'set-1', 10, 0);
  const backup = createBackupSnapshot(source.db, '1.0.0', 'system', createdAt);
  const target = await createMigratedTestDatabase();
  target.db
    .insert(exercises)
    .values({
      id: 'exercise-local',
      name: 'Local lift',
      normalizedName: 'local lift',
      trackingType: 'reps'
    })
    .run();
  target.db.insert(healthStepDays).values(createStepDay(1)).run();

  replaceBackupData(target.db, {
    ...backup,
    data: {
      ...backup.data,
      settings: {
        ...backup.data.settings,
        restTimerNotificationsEnabled: true
      }
    }
  });

  const restored = createBackupSnapshot(
    target.db,
    '1.0.0',
    'system',
    createdAt
  );
  expect(restored.data).toEqual({
    ...backup.data,
    settings: { ...backup.data.settings, restTimerNotificationsEnabled: true }
  });
  expect(target.db.select().from(healthStepDays).all()).toEqual([]);
});

test('an invalid v2 preference is rejected before any data is replaced', async () => {
  const { db } = await createMigratedTestDatabase();
  seedTrackedExercise(db);
  const before = createBackupSnapshot(db, '1.0.0', 'system', createdAt);
  const invalidBackup = createBackup({
    settings: {
      restTimerNotificationsEnabled: 'yes' as unknown as boolean
    }
  });

  expect(() => replaceBackupData(db, invalidBackup)).toThrow(
    expect.objectContaining({
      constructor: BackupValidationError,
      category: 'invalid-backup'
    })
  );
  expect(createBackupSnapshot(db, '1.0.0', 'system', createdAt)).toEqual(
    before
  );
});

test('replace-all restores a large Backup graph with a source Workout in a later batch', async () => {
  const { db } = await createMigratedTestDatabase();
  // Each backed-up table exceeds 999 binds, including the five-column tables.
  const suffixes = Array.from({ length: 210 }, (_, index) =>
    String(index).padStart(3, '0')
  );
  const backup = createBackup({
    data: {
      exercises: suffixes.map(backupExercise),
      workouts: suffixes.map(suffix =>
        workoutRow({
          id: `workout-${suffix}`,
          sourceWorkoutId: suffix === '000' ? 'workout-209' : null
        })
      ),
      workoutExercises: suffixes.map(suffix => ({
        id: `workout-exercise-${suffix}`,
        workoutId: `workout-${suffix}`,
        exerciseId: `exercise-${suffix}`,
        order: 0,
        supersetId: null,
        notes: null,
        sourceWorkoutExerciseId:
          suffix === '000' ? 'workout-exercise-209' : null
      })),
      sets: suffixes.map(suffix =>
        setRow({
          id: `set-${suffix}`,
          workoutExerciseId: `workout-exercise-${suffix}`,
          weightKg: null,
          sourceSetId: suffix === '000' ? 'set-209' : null
        })
      ),
      workoutTemplates: suffixes.map(suffix => ({
        id: `template-${suffix}`,
        name: `Template ${suffix}`,
        sourceWorkoutId: `workout-${suffix}`,
        createdAt: 1,
        updatedAt: 2
      })),
      workoutTemplateExercises: suffixes.map(suffix => ({
        id: `template-exercise-${suffix}`,
        templateId: `template-${suffix}`,
        exerciseId: `exercise-${suffix}`,
        order: 0,
        supersetId: null
      }))
    },
    settings: { weightUnit: 'lb' }
  });

  replaceBackupData(db, backup);

  expect(createBackupSnapshot(db, '1.0.0', 'system', createdAt)).toEqual(
    backup
  );
});

test('replace-all rebuilds personal records across the SQLite bind limit', async () => {
  const { db } = await createMigratedTestDatabase();
  const exerciseRows = Array.from({ length: 1_001 }, (_, index) =>
    backupExercise(String(index).padStart(4, '0'))
  );
  const trackedSuffixes = ['0000', '1000'];
  const backup = createBackup({
    data: {
      exercises: exerciseRows,
      workouts: [workoutRow()],
      workoutExercises: trackedSuffixes.map((suffix, order) => ({
        id: `workout-exercise-${suffix}`,
        workoutId: 'workout-1',
        exerciseId: `exercise-${suffix}`,
        order,
        supersetId: null,
        notes: null,
        sourceWorkoutExerciseId: null
      })),
      sets: trackedSuffixes.map((suffix, index) =>
        setRow({
          id: `set-${suffix}`,
          workoutExerciseId: `workout-exercise-${suffix}`,
          weightKg: null,
          reps: 10 + index
        })
      )
    }
  });

  replaceBackupData(db, backup);

  expect(
    createBackupSnapshot(db, '1.0.0', 'system', createdAt).data.exercises
  ).toEqual(exerciseRows);
  expect(
    db
      .select({
        exerciseId: personalRecords.exerciseId,
        setId: personalRecords.setId,
        reps: personalRecords.reps
      })
      .from(personalRecords)
      .orderBy(personalRecords.exerciseId)
      .all()
  ).toEqual([
    { exerciseId: 'exercise-0000', setId: 'set-0000', reps: 10 },
    { exerciseId: 'exercise-1000', setId: 'set-1000', reps: 11 }
  ]);
});

test('replace-all rolls back user-owned rows, settings, personal records and cached step days on a late failure', async () => {
  const { db, nodeClient } = await createMigratedTestDatabase();
  seedTrackedExercise(db);
  createTrackedSet(db, 'set-1', 10, 0);
  db.insert(workoutTemplates)
    .values({
      id: 'template-1',
      name: 'Local template',
      sourceWorkoutId: 'workout-1',
      createdAt: 1,
      updatedAt: 1
    })
    .run();
  db.insert(workoutTemplateExercises)
    .values({
      id: 'template-exercise-1',
      templateId: 'template-1',
      exerciseId: 'exercise-1',
      order: 0
    })
    .run();
  db.insert(appMeta)
    .values({ key: SETTINGS_KEYS.weightUnit, value: 'lb' })
    .onConflictDoUpdate({ target: appMeta.key, set: { value: 'lb' } })
    .run();
  db.insert(healthStepDays).values(createStepDay(1)).run();

  const before = createBackupSnapshot(db, '1.0.0', 'system', createdAt);
  const metadataBefore = db.select().from(appMeta).orderBy(appMeta.key).all();
  const recordsBefore = db.select().from(personalRecords).all();
  const stepDaysBefore = db.select().from(healthStepDays).all();
  expect(recordsBefore).toHaveLength(1);
  expect(stepDaysBefore).toHaveLength(1);

  nodeClient.execSync(`
    CREATE TRIGGER reject_backup_settings
    BEFORE INSERT ON app_meta
    WHEN NEW.key = '${SETTINGS_KEYS.weightUnit}'
      AND EXISTS (SELECT 1 FROM workouts WHERE id = 'replacement-workout')
    BEGIN
      SELECT RAISE(ABORT, 'backup settings write failed');
    END;
  `);
  const backup = createBackup({
    data: { workouts: [workoutRow({ id: 'replacement-workout' })] },
    settings: { weightUnit: 'kg' }
  });

  expect(() => replaceBackupData(db, backup)).toThrow(
    'backup settings write failed'
  );
  expect(createBackupSnapshot(db, '1.0.0', 'system', createdAt)).toEqual(
    before
  );
  expect(db.select().from(appMeta).orderBy(appMeta.key).all()).toEqual(
    metadataBefore
  );
  expect(db.select().from(personalRecords).all()).toEqual(recordsBefore);
  expect(db.select().from(healthStepDays).all()).toEqual(stepDaysBefore);
});
