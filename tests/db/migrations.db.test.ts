import { exercises, personalRecords, sets } from '@/src/db/schema';
import {
  assertNoExerciseNameMigrationConflicts,
  backfillExerciseEquipment,
  backfillNormalizedExerciseNames,
  ExerciseNameMigrationConflictError,
  hasExerciseEquipmentColumn
} from '@/src/db/exercise-name-migration';
import { createDrizzleDb, runDatabaseMigrations } from '@/src/db/client';
import { eq } from 'drizzle-orm';
import type { SQLiteDatabase } from 'expo-sqlite';
import assert from 'node:assert/strict';
import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import {
  closeTestDatabases,
  createTestDatabase,
  loadMigrations
} from '@/tests/support/db';

afterEach(closeTestDatabases);

test('exercise name migration reports active normalized duplicates before schema changes', async () => {
  const nodeClient = createTestDatabase();
  const sqliteClient = nodeClient as unknown as SQLiteDatabase;
  const db = createDrizzleDb(sqliteClient);

  await runDatabaseMigrations(sqliteClient, () =>
    migrate(db, loadMigrations(10))
  );
  nodeClient.execSync(`
    INSERT INTO exercises (id, name, category, is_archived, created_at)
    VALUES
      ('duplicate-a', ' ÜBUNG ', 'other', 0, 1),
      ('duplicate-b', 'übung', 'other', 0, 1),
      ('archived-duplicate', 'Übung', 'other', 1, 1);
  `);

  await assert.rejects(
    assertNoExerciseNameMigrationConflicts(sqliteClient),
    error => {
      assert.ok(error instanceof ExerciseNameMigrationConflictError);
      assert.deepEqual(error.conflicts, [
        {
          normalizedName: 'übung',
          exercises: [
            { id: 'duplicate-a', name: ' ÜBUNG ' },
            { id: 'duplicate-b', name: 'übung' }
          ]
        }
      ]);

      return true;
    }
  );
  assert.equal(
    nodeClient
      .getAllSync<{ name: string }>("PRAGMA table_info('exercises')")
      .some(column => column.name === 'normalized_name'),
    false
  );
});

test('exercise name migration backfills Unicode normalized names', async () => {
  const nodeClient = createTestDatabase();
  const sqliteClient = nodeClient as unknown as SQLiteDatabase;
  const db = createDrizzleDb(sqliteClient);

  await runDatabaseMigrations(sqliteClient, () =>
    migrate(db, loadMigrations(10))
  );
  nodeClient.execSync(`
    INSERT INTO exercises (id, name, category, is_archived, created_at)
    VALUES
      ('active', ' ÜBUNG ', 'other', 0, 1),
      ('archived', 'Übung', 'other', 1, 1);
  `);

  await assertNoExerciseNameMigrationConflicts(sqliteClient);
  await runDatabaseMigrations(sqliteClient, () =>
    migrate(db, loadMigrations(11))
  );
  backfillNormalizedExerciseNames(db);
  await runDatabaseMigrations(sqliteClient, () =>
    migrate(db, loadMigrations(14))
  );
  await backfillExerciseEquipment(sqliteClient);
  await runDatabaseMigrations(sqliteClient, () =>
    migrate(db, loadMigrations())
  );

  assert.deepEqual(
    db
      .select({
        id: exercises.id,
        normalizedName: exercises.normalizedName
      })
      .from(exercises)
      .all(),
    [
      { id: 'active', normalizedName: 'übung' },
      { id: 'archived', normalizedName: 'übung' }
    ]
  );
});

test('database migration resumes when equipment already exists', async () => {
  const nodeClient = createTestDatabase();
  const sqliteClient = nodeClient as unknown as SQLiteDatabase;
  const db = createDrizzleDb(sqliteClient);

  await runDatabaseMigrations(sqliteClient, () =>
    migrate(db, loadMigrations(13))
  );
  nodeClient.execSync(`
    ALTER TABLE exercises ADD equipment text;
    INSERT INTO exercises (
      id, name, normalized_name, category, equipment, created_at
    ) VALUES ('legacy-equipment', 'Squat', 'squat', 'legs', NULL, 1);
  `);

  assert.equal(await hasExerciseEquipmentColumn(sqliteClient), true);

  const allMigrations = loadMigrations();
  const migrationsThroughExistingEquipmentColumn = {
    ...allMigrations,
    journal: {
      entries: allMigrations.journal.entries.filter(entry => entry.idx <= 13)
    }
  };
  const migrationsAfterExistingEquipmentColumn = {
    ...allMigrations,
    journal: {
      entries: allMigrations.journal.entries.filter(entry => entry.idx !== 14)
    }
  };

  await runDatabaseMigrations(sqliteClient, () =>
    migrate(db, migrationsThroughExistingEquipmentColumn)
  );
  await backfillExerciseEquipment(sqliteClient);
  await runDatabaseMigrations(sqliteClient, () =>
    migrate(db, migrationsAfterExistingEquipmentColumn)
  );

  assert.equal(
    db
      .select({ name: exercises.name })
      .from(exercises)
      .where(eq(exercises.id, 'legacy-equipment'))
      .get()?.name,
    'Squat'
  );
  assert.equal(
    nodeClient.getFirstSync<{ createdAt: number }>(
      'SELECT MAX(created_at) AS createdAt FROM __drizzle_migrations'
    )?.createdAt,
    allMigrations.journal.entries.at(-1)?.when
  );
  assert.deepEqual(
    nodeClient
      .getAllSync<{ name: string }>("PRAGMA table_info('exercises')")
      .map(column => column.name)
      .filter(name => ['category', 'equipment'].includes(name)),
    []
  );
});

test('dropping the effort rating keeps every set', async () => {
  const nodeClient = createTestDatabase();
  const sqliteClient = nodeClient as unknown as SQLiteDatabase;
  const db = createDrizzleDb(sqliteClient);

  await runDatabaseMigrations(sqliteClient, () =>
    migrate(db, loadMigrations(11))
  );
  backfillNormalizedExerciseNames(db);
  await runDatabaseMigrations(sqliteClient, () =>
    migrate(db, loadMigrations(14))
  );
  await backfillExerciseEquipment(sqliteClient);
  await runDatabaseMigrations(sqliteClient, () =>
    migrate(db, loadMigrations(18))
  );
  nodeClient.execSync(`
    INSERT INTO exercises (id, name, normalized_name, created_at)
    VALUES ('exercise-1', 'Squat', 'squat', 1);
    INSERT INTO workouts (id, name, status, started_at, date_key)
    VALUES ('workout-1', 'Legs', 'completed', 1, '2026-09-05');
    INSERT INTO workout_exercises (id, workout_id, exercise_id, "order")
    VALUES ('workout-exercise-1', 'workout-1', 'exercise-1', 0);
    INSERT INTO sets (id, workout_exercise_id, "order", weight_kg, reps, rpe, status)
    VALUES
      ('set-1', 'workout-exercise-1', 0, 100, 5, 8, 'completed'),
      ('set-2', 'workout-exercise-1', 1, 100, 5, NULL, 'pending');
  `);

  await runDatabaseMigrations(sqliteClient, () =>
    migrate(db, loadMigrations())
  );

  assert.deepEqual(
    db
      .select({ id: sets.id, weightKg: sets.weightKg, reps: sets.reps })
      .from(sets)
      .all(),
    [
      { id: 'set-1', weightKg: 100, reps: 5 },
      { id: 'set-2', weightKg: 100, reps: 5 }
    ]
  );
  assert.equal(
    nodeClient
      .getAllSync<{ name: string }>('PRAGMA table_info(sets)')
      .some(column => column.name === 'rpe'),
    false
  );
});

test('dropping exercise muscles and equipment keeps every exercise', async () => {
  const nodeClient = createTestDatabase();
  const sqliteClient = nodeClient as unknown as SQLiteDatabase;
  const db = createDrizzleDb(sqliteClient);

  await runDatabaseMigrations(sqliteClient, () =>
    migrate(db, loadMigrations(11))
  );
  backfillNormalizedExerciseNames(db);
  await runDatabaseMigrations(sqliteClient, () =>
    migrate(db, loadMigrations(14))
  );
  await backfillExerciseEquipment(sqliteClient);
  await runDatabaseMigrations(sqliteClient, () =>
    migrate(db, loadMigrations(19))
  );
  nodeClient.execSync(`
    INSERT INTO exercises (
      id, name, normalized_name, equipment, primary_muscles,
      secondary_muscles, is_custom, created_at
    ) VALUES
      ('exercise-1', 'Squat', 'squat', 'barbell', '["quads"]', '["glutes"]', 0, 1),
      ('exercise-2', 'Plank', 'plank', NULL, NULL, NULL, 1, 2);
  `);

  await runDatabaseMigrations(sqliteClient, () =>
    migrate(db, loadMigrations())
  );

  assert.deepEqual(
    db
      .select({
        id: exercises.id,
        name: exercises.name,
        isCustom: exercises.isCustom
      })
      .from(exercises)
      .all(),
    [
      { id: 'exercise-1', name: 'Squat', isCustom: 0 },
      { id: 'exercise-2', name: 'Plank', isCustom: 1 }
    ]
  );
  assert.deepEqual(
    nodeClient
      .getAllSync<{ name: string }>("PRAGMA table_info('exercises')")
      .map(column => column.name)
      .filter(name =>
        ['equipment', 'primary_muscles', 'secondary_muscles'].includes(name)
      ),
    []
  );
});

test('reps-and-time exercises become reps without their personal records', async () => {
  const nodeClient = createTestDatabase();
  const sqliteClient = nodeClient as unknown as SQLiteDatabase;
  const db = createDrizzleDb(sqliteClient);

  await runDatabaseMigrations(sqliteClient, () =>
    migrate(db, loadMigrations(11))
  );
  backfillNormalizedExerciseNames(db);
  await runDatabaseMigrations(sqliteClient, () =>
    migrate(db, loadMigrations(14))
  );
  await backfillExerciseEquipment(sqliteClient);
  await runDatabaseMigrations(sqliteClient, () =>
    migrate(db, loadMigrations(20))
  );
  nodeClient.execSync(`
    INSERT INTO exercises (id, name, normalized_name, tracking_type, created_at)
    VALUES
      ('exercise-1', 'Burpee', 'burpee', 'reps_time', 1),
      ('exercise-2', 'Squat', 'squat', 'weight_reps', 2);
    INSERT INTO workouts (id, name, status, started_at, date_key)
    VALUES ('workout-1', 'Conditioning', 'completed', 1, '2026-12-11');
    INSERT INTO workout_exercises (id, workout_id, exercise_id, "order")
    VALUES
      ('workout-exercise-1', 'workout-1', 'exercise-1', 0),
      ('workout-exercise-2', 'workout-1', 'exercise-2', 1);
    INSERT INTO sets (id, workout_exercise_id, "order", weight_kg, reps, duration_ms, status)
    VALUES
      ('set-1', 'workout-exercise-1', 0, NULL, 12, 40000, 'completed'),
      ('set-2', 'workout-exercise-2', 0, 100, 5, NULL, 'completed');
    INSERT INTO personal_records (
      id, exercise_id, set_id, tracking_type, score, reps, duration_ms,
      estimated_1rm, achieved_at
    ) VALUES
      ('record-1', 'exercise-1', 'set-1', 'reps_time', 0.3, 12, 40000, 0, 1),
      ('record-2', 'exercise-2', 'set-2', 'weight_reps', 116.67, 5, NULL, 116.67, 1);
  `);

  await runDatabaseMigrations(sqliteClient, () =>
    migrate(db, loadMigrations())
  );

  assert.deepEqual(
    db
      .select({ id: exercises.id, trackingType: exercises.trackingType })
      .from(exercises)
      .all(),
    [
      { id: 'exercise-1', trackingType: 'reps' },
      { id: 'exercise-2', trackingType: 'weight_reps' }
    ]
  );
  assert.deepEqual(
    db
      .select({ id: sets.id, reps: sets.reps, durationMs: sets.durationMs })
      .from(sets)
      .all(),
    [
      { id: 'set-1', reps: 12, durationMs: 40000 },
      { id: 'set-2', reps: 5, durationMs: null }
    ]
  );
  assert.deepEqual(
    db
      .select({
        id: personalRecords.id,
        trackingType: personalRecords.trackingType
      })
      .from(personalRecords)
      .all(),
    [{ id: 'record-2', trackingType: 'weight_reps' }]
  );
});

// Catches the step cache drop taking workouts or stored settings with it.
test('upgrading drops cached step rows and keeps workouts', async () => {
  const nodeClient = createTestDatabase();
  const sqliteClient = nodeClient as unknown as SQLiteDatabase;
  const db = createDrizzleDb(sqliteClient);

  await runDatabaseMigrations(sqliteClient, () =>
    migrate(db, loadMigrations(18))
  );
  nodeClient.execSync(`
    INSERT INTO workouts (id, name, status, started_at, date_key)
    VALUES ('workout-1', 'Push', 'completed', 1, '2026-09-05');
    INSERT INTO health_step_days (date_key, steps, start_at, end_at, synced_at)
    VALUES ('2026-09-05', 4000, 1, 2, 3);
    INSERT INTO app_meta (key, value)
    VALUES ('settings.step_goal', '15000');
  `);

  await runDatabaseMigrations(sqliteClient, () =>
    migrate(db, loadMigrations())
  );

  assert.deepEqual(
    nodeClient.getAllSync(
      "SELECT name FROM sqlite_master WHERE name LIKE 'health_step_days%'"
    ),
    []
  );
  assert.deepEqual(nodeClient.getAllSync('SELECT id, name FROM workouts'), [
    { id: 'workout-1', name: 'Push' }
  ]);
  assert.deepEqual(
    nodeClient.getAllSync(
      "SELECT value FROM app_meta WHERE key = 'settings.step_goal'"
    ),
    [{ value: '15000' }]
  );
});
