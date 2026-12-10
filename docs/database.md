# Database

Read this when changing SQLite lifecycle, Drizzle setup, schema, seeds, or migrations.

## Lifecycle ownership

`DatabaseProvider` is the single application entry point for SQLite setup, migrations, seeds, and Drizzle wiring. App code uses the provider instead of creating a second lifecycle.

Application code does not call `useSQLiteContext`, `createDrizzleDb`, `migrate`, or `runSeedIfNeeded` directly. Development tooling is the exception.

## Schema and migrations

1. Change the source schema.
2. Generate the migration with Drizzle tooling.
3. Run the applicable database checks from [`AGENTS.md`](../AGENTS.md).

Migration SQL, snapshots, `_journal.json`, `migrations.js`, generated SQL, and SQLite migration state are generated artifacts. Keep them tool-owned: never edit, patch, or hand-write them.

## Rebuild database

The rebuild ([decision 0002](decisions/0002-rebuild-liftlog-as-a-native-logbook.md#scope-and-data)) keeps its own SQLite file, `logbook.db`, and never opens `workout.db` or reads the current tables. Its schema is `src/logbook/db/schema.ts`, its migrations live in `src/logbook/db/migrations`, and `migrateLogbookDatabase` in `src/logbook/db/client.ts` is its startup migration, built on the same `runDatabaseMigrations` lifecycle. Generate its migrations with `pnpm exec drizzle-kit generate --config drizzle.logbook.config.ts --name <name>`; the same generated-artifact rules apply. Database tests load them with `loadMigrations(undefined, 'src/logbook/db/migrations')`.
