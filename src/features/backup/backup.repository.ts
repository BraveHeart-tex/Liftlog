import type { DrizzleDb } from '@/src/db/client';
import { parseBackupEnvelope } from '@/src/features/backup/backup.codec';
import {
  appMeta,
  exercises,
  healthStepDays,
  personalRecords,
  sets,
  workoutExercises,
  workoutTemplateExercises,
  workoutTemplates,
  workouts
} from '@/src/db/schema';
import {
  getSettingsSnapshot,
  SETTINGS_KEYS
} from '@/src/features/settings/settings.repository';
import { rebuildPersonalRecordsForExercisesInTransaction } from '@/src/features/progress/progress.repository';
import { asc, getTableColumns, sql } from 'drizzle-orm';
import type { SQLiteTable } from 'drizzle-orm/sqlite-core';
import type { LiftLogBackupV4 } from '@/src/features/backup/backup.types';
import type { ThemePreference } from '@/src/theme/theme-preference';
import { applicationUpdateExclusion } from '@/src/features/app-updates/update-exclusion';

const byId = <T extends { id: string }>(left: T, right: T) =>
  left.id.localeCompare(right.id);

function insertBackupRows<T extends SQLiteTable>(
  db: DrizzleDb,
  table: T,
  rows: T['$inferInsert'][]
): void {
  // Budget one bind per column against the Android SQLite limit.
  const batchSize = Math.floor(
    999 / Object.keys(getTableColumns(table)).length
  );

  for (let index = 0; index < rows.length; index += batchSize) {
    db.insert(table)
      .values(rows.slice(index, index + batchSize))
      .run();
  }
}

export function createBackupSnapshot(
  db: DrizzleDb,
  appVersion: string,
  themePreference: ThemePreference,
  createdAt = new Date().toISOString()
): LiftLogBackupV4 {
  return db.transaction(tx => {
    const settings = getSettingsSnapshot(tx);
    const exerciseRows = tx
      .select()
      .from(exercises)
      .orderBy(asc(exercises.id))
      .all();
    const workoutRows = tx
      .select()
      .from(workouts)
      .orderBy(asc(workouts.id))
      .all();
    const workoutExerciseRows = tx
      .select()
      .from(workoutExercises)
      .orderBy(
        asc(workoutExercises.workoutId),
        asc(workoutExercises.order),
        asc(workoutExercises.id)
      )
      .all();
    const setRows = tx
      .select()
      .from(sets)
      .orderBy(asc(sets.workoutExerciseId), asc(sets.order), asc(sets.id))
      .all();
    const templateRows = tx
      .select()
      .from(workoutTemplates)
      .orderBy(asc(workoutTemplates.id))
      .all();
    const templateExerciseRows = tx
      .select()
      .from(workoutTemplateExercises)
      .orderBy(
        asc(workoutTemplateExercises.templateId),
        asc(workoutTemplateExercises.order),
        asc(workoutTemplateExercises.id)
      )
      .all();

    return {
      format: 'liftlog-backup',
      schemaVersion: 4,
      createdAt,
      appVersion,
      data: {
        exercises: exerciseRows.sort(byId),
        workouts: workoutRows.sort(byId),
        workoutExercises: workoutExerciseRows,
        sets: setRows,
        workoutTemplates: templateRows.sort(byId),
        workoutTemplateExercises: templateExerciseRows,
        settings,
        themePreference
      }
    };
  });
}

/** Replaces only user-owned data. Operational metadata and imported-device cache stay out. */
export function replaceBackupData(
  db: DrizzleDb,
  backup: LiftLogBackupV4
): void {
  const validatedBackup = parseBackupEnvelope(backup);

  if (
    validatedBackup.data.workouts.some(
      workout => workout.status === 'in_progress'
    )
  ) {
    applicationUpdateExclusion.assertWorkoutCreationAllowed();
  }

  db.transaction(tx => {
    tx.delete(personalRecords).run();
    tx.delete(sets).run();
    tx.delete(workoutExercises).run();
    tx.delete(workoutTemplateExercises).run();
    tx.delete(workoutTemplates).run();
    tx.delete(workouts).run();
    tx.delete(exercises).run();
    tx.delete(healthStepDays).run();

    // A source Workout can be in a later batch. SQLite checks deferred
    // references at commit and resets this setting when the transaction ends.
    tx.run(sql`PRAGMA defer_foreign_keys = ON`);

    const data = validatedBackup.data;
    insertBackupRows(tx, exercises, data.exercises);
    insertBackupRows(tx, workouts, data.workouts);
    insertBackupRows(tx, workoutTemplates, data.workoutTemplates);
    insertBackupRows(tx, workoutExercises, data.workoutExercises);
    insertBackupRows(
      tx,
      workoutTemplateExercises,
      data.workoutTemplateExercises
    );
    insertBackupRows(tx, sets, data.sets);

    const settings = data.settings;
    const values = [
      [SETTINGS_KEYS.weightUnit, settings.weightUnit],
      [SETTINGS_KEYS.restTimerDuration, String(settings.restTimerDuration)],
      [
        SETTINGS_KEYS.restTimerPresets,
        JSON.stringify(settings.restTimerPresets)
      ],
      [
        SETTINGS_KEYS.healthConnectStepsEnabled,
        String(settings.healthConnectStepsEnabled)
      ],
      [SETTINGS_KEYS.stepGoal, String(settings.stepGoal)],
      [
        SETTINGS_KEYS.restTimerNotificationsEnabled,
        String(settings.restTimerNotificationsEnabled)
      ]
    ].map(([key, value]) => ({ key, value }));
    tx.insert(appMeta)
      .values(values)
      .onConflictDoUpdate({
        target: appMeta.key,
        set: { value: sql`excluded.value` }
      })
      .run();

    rebuildPersonalRecordsForExercisesInTransaction(
      tx,
      data.exercises.map(exercise => exercise.id)
    );

    const violations = tx.all<{ table: string }>(sql`PRAGMA foreign_key_check`);

    if (violations.length > 0) {
      throw new Error('Backup replacement failed foreign-key validation.');
    }
  });
}
