import { toLocalDateKey } from '@/src/lib/utils/date.utils';
import { generateUuid } from '@/src/lib/utils/uuid.utils';
import { sql } from 'drizzle-orm';
import {
  type AnySQLiteColumn,
  foreignKey,
  index,
  integer,
  real,
  sqliteTable,
  text,
  uniqueIndex
} from 'drizzle-orm/sqlite-core';

export const appMeta = sqliteTable('app_meta', {
  key: text('key').primaryKey(),
  value: text('value').notNull()
});

export const exercises = sqliteTable(
  'exercises',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => generateUuid()),
    name: text('name').notNull(),
    normalizedName: text('normalized_name').notNull(),
    equipment: text('equipment'),
    trackingType: text('tracking_type').notNull().default('weight_reps'),
    primaryMuscles: text('primary_muscles'),
    secondaryMuscles: text('secondary_muscles'),
    isCustom: integer('is_custom').notNull().default(0),
    isArchived: integer('is_archived').notNull().default(0),
    createdAt: integer('created_at')
      .notNull()
      .$defaultFn(() => Date.now())
  },
  table => [
    index('exercises_is_archived_name_idx').on(table.isArchived, table.name),
    uniqueIndex('exercises_active_normalized_name_uidx')
      .on(table.normalizedName)
      .where(sql`${table.isArchived} = 0`)
  ]
);

export const workouts = sqliteTable(
  'workouts',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => generateUuid()),
    name: text('name').notNull(),
    status: text('status').notNull().default('in_progress'),
    startedAt: integer('started_at')
      .notNull()
      .$defaultFn(() => Date.now()),
    dateKey: text('date_key')
      .notNull()
      .$defaultFn(() => toLocalDateKey(Date.now())),
    completedAt: integer('completed_at'),
    notes: text('notes'),
    sourceSnapshot: text('source_snapshot'),
    sourceWorkoutId: text('source_workout_id').references(
      (): AnySQLiteColumn => workouts.id,
      { onDelete: 'set null' }
    ),
    templateId: text('template_id')
  },
  table => [
    index('workouts_status_date_key_started_at_idx').on(
      table.status,
      table.dateKey,
      table.startedAt
    ),
    index('workouts_status_started_at_idx').on(table.status, table.startedAt),
    index('workouts_source_workout_id_idx').on(table.sourceWorkoutId),
    foreignKey({
      name: 'workouts_template_id_fk',
      columns: [table.templateId],
      // The annotation breaks the workouts and templates type cycle.
      foreignColumns: [((): AnySQLiteColumn => workoutTemplates.id)()]
    }).onDelete('set null'),
    index('workouts_template_id_idx').on(table.templateId)
  ]
);

export const workoutExercises = sqliteTable(
  'workout_exercises',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => generateUuid()),
    workoutId: text('workout_id')
      .notNull()
      .references(() => workouts.id, { onDelete: 'cascade' }),
    exerciseId: text('exercise_id')
      .notNull()
      .references(() => exercises.id, { onDelete: 'restrict' }),
    order: integer('order').notNull(),
    supersetId: text('superset_id'),
    notes: text('notes'),
    sourceWorkoutExerciseId: text('source_workout_exercise_id')
  },
  table => [
    index('workout_exercises_workout_id_order_idx').on(
      table.workoutId,
      table.order
    ),
    index('workout_exercises_exercise_id_workout_id_idx').on(
      table.exerciseId,
      table.workoutId
    ),
    index('workout_exercises_source_workout_exercise_id_idx').on(
      table.sourceWorkoutExerciseId
    )
  ]
);

export const workoutTemplates = sqliteTable(
  'workout_templates',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => generateUuid()),
    name: text('name').notNull(),
    sourceWorkoutId: text('source_workout_id'),
    createdAt: integer('created_at')
      .notNull()
      .$defaultFn(() => Date.now()),
    updatedAt: integer('updated_at')
      .notNull()
      .$defaultFn(() => Date.now())
  },
  table => [
    foreignKey({
      name: 'workout_templates_source_workout_id_fk',
      columns: [table.sourceWorkoutId],
      foreignColumns: [workouts.id]
    }).onDelete('set null'),
    index('workout_templates_source_workout_id_idx').on(table.sourceWorkoutId),
    index('workout_templates_updated_at_idx').on(table.updatedAt),
    index('workout_templates_name_idx').on(table.name)
  ]
);

export const workoutTemplateExercises = sqliteTable(
  'workout_template_exercises',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => generateUuid()),
    templateId: text('template_id')
      .notNull()
      .references(() => workoutTemplates.id, { onDelete: 'cascade' }),
    exerciseId: text('exercise_id')
      .notNull()
      .references(() => exercises.id, { onDelete: 'restrict' }),
    order: integer('order').notNull(),
    supersetId: text('superset_id')
  },
  table => [
    index('workout_template_exercises_template_id_order_idx').on(
      table.templateId,
      table.order
    ),
    index('workout_template_exercises_exercise_id_template_id_idx').on(
      table.exerciseId,
      table.templateId
    )
  ]
);

export const sets = sqliteTable(
  'sets',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => generateUuid()),
    workoutExerciseId: text('workout_exercise_id')
      .notNull()
      .references(() => workoutExercises.id, { onDelete: 'cascade' }),
    order: integer('order').notNull(),
    weightKg: real('weight_kg'),
    reps: integer('reps'),
    distanceMeters: real('distance_meters'),
    durationMs: integer('duration_ms'),
    durationSeconds: integer('duration_seconds'),
    rpe: integer('rpe'),
    status: text('status').notNull().default('pending'),
    completedAt: integer('completed_at'),
    sourceSetId: text('source_set_id')
  },
  table => [
    index('sets_workout_exercise_id_status_order_idx').on(
      table.workoutExerciseId,
      table.status,
      table.order
    ),
    index('sets_source_set_id_idx').on(table.sourceSetId)
  ]
);

export const personalRecords = sqliteTable(
  'personal_records',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => generateUuid()),
    exerciseId: text('exercise_id')
      .notNull()
      .references(() => exercises.id, { onDelete: 'restrict' }),
    setId: text('set_id')
      .notNull()
      .references(() => sets.id, { onDelete: 'cascade' }),
    trackingType: text('tracking_type').notNull().default('weight_reps'),
    score: real('score').notNull(),
    weightKg: real('weight_kg'),
    reps: integer('reps'),
    distanceMeters: real('distance_meters'),
    durationMs: integer('duration_ms'),
    durationSeconds: integer('duration_seconds'),
    estimated1rm: real('estimated_1rm').notNull(),
    achievedAt: integer('achieved_at').notNull()
  },
  table => [
    index('personal_records_exercise_id_achieved_at_idx').on(
      table.exerciseId,
      table.achievedAt
    ),
    index('personal_records_set_id_idx').on(table.setId)
  ]
);

export const healthStepDays = sqliteTable(
  'health_step_days',
  {
    dateKey: text('date_key').primaryKey(),
    steps: integer('steps').notNull().default(0),
    startAt: integer('start_at').notNull(),
    endAt: integer('end_at').notNull(),
    syncedAt: integer('synced_at').notNull()
  },
  table => [
    index('health_step_days_start_at_idx').on(table.startAt),
    index('health_step_days_synced_at_idx').on(table.syncedAt)
  ]
);

export type AppMeta = typeof appMeta.$inferSelect;

export type NewAppMeta = typeof appMeta.$inferInsert;

export type Exercise = typeof exercises.$inferSelect;

export type NewExercise = Omit<typeof exercises.$inferInsert, 'normalizedName'>;

export type Workout = typeof workouts.$inferSelect;

export type NewWorkout = typeof workouts.$inferInsert;

export type WorkoutExercise = typeof workoutExercises.$inferSelect;

export type NewWorkoutExercise = typeof workoutExercises.$inferInsert;

export type WorkoutTemplate = typeof workoutTemplates.$inferSelect;

export type NewWorkoutTemplate = typeof workoutTemplates.$inferInsert;

export type WorkoutTemplateExercise =
  typeof workoutTemplateExercises.$inferSelect;

export type NewWorkoutTemplateExercise =
  typeof workoutTemplateExercises.$inferInsert;

export type Set = typeof sets.$inferSelect;

export type NewSet = typeof sets.$inferInsert;

export type PersonalRecord = typeof personalRecords.$inferSelect;

export type NewPersonalRecord = typeof personalRecords.$inferInsert;

export type HealthStepDay = typeof healthStepDays.$inferSelect;

export type NewHealthStepDay = typeof healthStepDays.$inferInsert;
