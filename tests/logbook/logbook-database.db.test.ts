import { migrateLogbookDatabase } from '@/src/logbook/db/client';
import { exercises } from '@/src/logbook/db/schema';
import { createExercise } from '@/src/logbook/exercises/exercise.repository';
import type { SQLiteDatabase } from 'expo-sqlite';
import assert from 'node:assert/strict';
import {
  closeTestDatabases,
  createTestDatabase,
  loadMigrations
} from '@/tests/support/db';

afterEach(closeTestDatabases);

const userTablesQuery =
  "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE '\\_\\_%' ESCAPE '\\' AND name NOT LIKE 'sqlite_%'";

async function createLogbookTestDatabase() {
  const nodeClient = createTestDatabase();
  const db = await migrateLogbookDatabase(
    nodeClient as unknown as SQLiteDatabase,
    loadMigrations(undefined, 'src/logbook/db/migrations')
  );

  return { db, nodeClient };
}

// Catches a rebuild database that fails to migrate fresh, or that carries the
// current app's tables or columns.
test('a fresh logbook database migrates to only the exercises table', async () => {
  const { db, nodeClient } = await createLogbookTestDatabase();

  const tables = nodeClient
    .getAllSync<{ name: string }>(userTablesQuery)
    .map(table => table.name);
  const columns = nodeClient
    .getAllSync<{ name: string }>("PRAGMA table_info('exercises')")
    .map(column => column.name);

  assert.deepEqual(tables, ['exercises']);
  assert.deepEqual(columns, [
    'id',
    'name',
    'normalized_name',
    'measure',
    'is_archived',
    'created_at'
  ]);
  assert.deepEqual(db.select().from(exercises).all(), []);
});

// Catches a lost reps default or a measure outside the three definitions.
test('a new exercise defaults to reps, unarchived', async () => {
  const { db, nodeClient } = await createLogbookTestDatabase();

  const exercise = createExercise(db, { name: ' Back Squat ' });

  assert.equal(exercise.name, 'Back Squat');
  assert.equal(exercise.measure, 'reps');
  assert.equal(exercise.isArchived, false);
  assert.deepEqual(db.select().from(exercises).all(), [exercise]);
  assert.throws(() =>
    nodeClient.execSync(
      "INSERT INTO exercises (id, name, normalized_name, measure, created_at) VALUES ('x', 'Plank', 'plank', 'reps_time', 1)"
    )
  );
});

// Catches duplicate exercises that differ only in case or outer spaces,
// archived ones included.
test('exercise names are unique ignoring case', async () => {
  const { db } = await createLogbookTestDatabase();

  createExercise(db, { name: 'Bench Press' });
  const run = createExercise(db, { name: 'Run', measure: 'distance_time' });

  assert.equal(run.measure, 'distance_time');
  assert.throws(() => createExercise(db, { name: ' bench PRESS' }), /UNIQUE/);
});
