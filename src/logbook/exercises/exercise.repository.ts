import type { LogbookDb } from '@/src/logbook/db/client';
import { exercises, type Exercise } from '@/src/logbook/db/schema';
import {
  DEFAULT_MEASURE,
  type Measure
} from '@/src/logbook/exercises/measure.domain';

/** The key that makes exercise names unique ignoring case and outer spaces. */
function normalizeExerciseName(name: string): string {
  return name.trim().toLowerCase();
}

interface CreateExerciseInput {
  name: string;
  measure?: Measure;
}

/** Rejects a name that matches an existing exercise ignoring case. */
export function createExercise(
  db: LogbookDb,
  { name, measure = DEFAULT_MEASURE }: CreateExerciseInput
): Exercise {
  return db
    .insert(exercises)
    .values({
      name: name.trim(),
      normalizedName: normalizeExerciseName(name),
      measure
    })
    .returning()
    .get();
}
