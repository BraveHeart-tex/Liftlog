import type { DrizzleDb } from '@/src/db/client';
import {
  exercises,
  sets,
  workoutExercises,
  workouts,
  type Exercise,
  type Set,
  type Workout,
  type WorkoutExercise
} from '@/src/db/schema';
import { and, asc, count, desc, eq, gte, lt, lte } from 'drizzle-orm';

export {
  HISTORICAL_WORKOUT_DRAFT_STATUS,
  HISTORICAL_WORKOUT_EDIT_DRAFT_STATUS,
  HistoricalWorkoutEditDraftConflictError,
  createHistoricalWorkoutDraft,
  createHistoricalWorkoutDraftFromTemplate,
  createHistoricalWorkoutEditDraft,
  deleteWorkout,
  getHistoricalWorkoutDraftQuery,
  getHistoricalWorkoutEditDraftQuery,
  getWorkoutByIdQuery,
  getWorkoutHistoryDetailRowsQuery,
  mapWorkoutHistoryDetailRows,
  repeatWorkout,
  saveHistoricalWorkoutDraft,
  saveHistoricalWorkoutEditDraft
} from '@/src/features/workouts/shared/workout.repository';

export interface WorkoutCalendarDateRange {
  endAt: number;
  endDateKey: string;
  startAt: number;
  startDateKey: string;
}

export function getCompletedWorkoutCountRowsQuery(
  db: DrizzleDb,
  dateRange: WorkoutCalendarDateRange
) {
  return db
    .select({
      dateKey: workouts.dateKey,
      workoutCount: count(workouts.id)
    })
    .from(workouts)
    .where(
      and(
        eq(workouts.status, 'completed'),
        gte(workouts.dateKey, dateRange.startDateKey),
        lte(workouts.dateKey, dateRange.endDateKey)
      )
    )
    .groupBy(workouts.dateKey)
    .orderBy(desc(workouts.dateKey));
}

export function getCompletedWorkoutLogRowsForDateKeyQuery(
  db: DrizzleDb,
  dateKey: Workout['dateKey']
) {
  return db
    .select({
      workout: workouts,
      setCount: count(sets.id)
    })
    .from(workouts)
    .leftJoin(workoutExercises, eq(workoutExercises.workoutId, workouts.id))
    .leftJoin(
      sets,
      and(
        eq(sets.workoutExerciseId, workoutExercises.id),
        eq(sets.status, 'completed')
      )
    )
    .where(and(eq(workouts.status, 'completed'), eq(workouts.dateKey, dateKey)))
    .groupBy(workouts.id)
    .orderBy(desc(workouts.completedAt), desc(workouts.startedAt));
}

interface TimelinePageExercise {
  workoutExercise: WorkoutExercise;
  exercise: Exercise | null;
  sets: Set[];
}

interface TimelinePage {
  workout: Workout;
  setCount: number;
  exercises: TimelinePageExercise[];
}

/**
 * Reads the earlier pages before a date as one batch: completed workouts newest
 * day first and same-day workouts oldest first, each with its exercises and
 * completed sets. It reads one page past the limit to tell whether more remain.
 */
export function getTimelinePageRowsQuery(
  db: DrizzleDb,
  beforeDateKey: Workout['dateKey'],
  pageLimit: number
) {
  const pageWorkouts = db.$with('timeline_page_workouts').as(
    db
      .select({ id: workouts.id })
      .from(workouts)
      .where(
        and(
          eq(workouts.status, 'completed'),
          lt(workouts.dateKey, beforeDateKey)
        )
      )
      .orderBy(
        desc(workouts.dateKey),
        asc(workouts.startedAt),
        asc(workouts.id)
      )
      .limit(pageLimit + 1)
  );

  return db
    .with(pageWorkouts)
    .select({
      workout: workouts,
      workoutExercise: workoutExercises,
      exercise: exercises,
      set: sets
    })
    .from(pageWorkouts)
    .innerJoin(workouts, eq(workouts.id, pageWorkouts.id))
    .leftJoin(workoutExercises, eq(workoutExercises.workoutId, workouts.id))
    .leftJoin(exercises, eq(workoutExercises.exerciseId, exercises.id))
    .leftJoin(
      sets,
      and(
        eq(sets.workoutExerciseId, workoutExercises.id),
        eq(sets.status, 'completed')
      )
    )
    .orderBy(
      desc(workouts.dateKey),
      asc(workouts.startedAt),
      asc(workouts.id),
      asc(workoutExercises.order),
      asc(sets.order)
    );
}

/**
 * Counts the earlier pages before a date down to an older date, so one batch of
 * that many pages reaches every page on the older date.
 */
function getTimelinePageCountThroughDateQuery(
  db: DrizzleDb,
  beforeDateKey: Workout['dateKey'],
  throughDateKey: Workout['dateKey']
) {
  return db
    .select({ pageCount: count(workouts.id) })
    .from(workouts)
    .where(
      and(
        eq(workouts.status, 'completed'),
        lt(workouts.dateKey, beforeDateKey),
        gte(workouts.dateKey, throughDateKey)
      )
    );
}

export function countTimelinePagesThroughDate(
  db: DrizzleDb,
  beforeDateKey: Workout['dateKey'],
  throughDateKey: Workout['dateKey']
): number {
  return (
    getTimelinePageCountThroughDateQuery(
      db,
      beforeDateKey,
      throughDateKey
    ).get()?.pageCount ?? 0
  );
}

type TimelinePageRow = ReturnType<
  ReturnType<typeof getTimelinePageRowsQuery>['all']
>[number];

export function mapTimelinePageRows(
  rows: TimelinePageRow[],
  pageLimit: number
): { pages: TimelinePage[]; hasMorePages: boolean } {
  const pageByWorkoutId = new Map<Workout['id'], TimelinePage>();
  const exerciseByWorkoutExerciseId = new Map<
    WorkoutExercise['id'],
    TimelinePageExercise
  >();

  for (const row of rows) {
    let page = pageByWorkoutId.get(row.workout.id);

    if (!page) {
      page = { workout: row.workout, setCount: 0, exercises: [] };
      pageByWorkoutId.set(row.workout.id, page);
    }

    if (!row.workoutExercise) {
      continue;
    }

    let pageExercise = exerciseByWorkoutExerciseId.get(row.workoutExercise.id);

    if (!pageExercise) {
      pageExercise = {
        workoutExercise: row.workoutExercise,
        exercise: row.exercise,
        sets: []
      };
      exerciseByWorkoutExerciseId.set(row.workoutExercise.id, pageExercise);
      page.exercises.push(pageExercise);
    }

    if (row.set) {
      pageExercise.sets.push(row.set);
      page.setCount += 1;
    }
  }

  const pages = Array.from(pageByWorkoutId.values());

  return {
    pages: pages.slice(0, pageLimit),
    hasMorePages: pages.length > pageLimit
  };
}
