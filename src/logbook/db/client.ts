import { runDatabaseMigrations } from '@/src/db/client';
import { exercises } from '@/src/logbook/db/schema';
import {
  drizzle,
  type ExpoSQLiteDatabase
} from 'drizzle-orm/expo-sqlite/driver';
import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import type { SQLiteDatabase } from 'expo-sqlite';

const schema = { exercises };

export type LogbookDb = ExpoSQLiteDatabase<typeof schema>;

type LogbookMigrations = Parameters<typeof migrate>[1];

function createLogbookDb(client: SQLiteDatabase): LogbookDb {
  return drizzle(client, { schema });
}

/**
 * Startup migration for the rebuild database, run once per launch on its own
 * file, `logbook.db`; it never opens the current app's `workout.db` (D19).
 */
export async function migrateLogbookDatabase(
  client: SQLiteDatabase,
  migrations: LogbookMigrations
): Promise<LogbookDb> {
  const db = createLogbookDb(client);

  await runDatabaseMigrations(client, () => migrate(db, migrations));

  return db;
}
