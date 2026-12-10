/**
 * What an exercise records as its result. Each measure is defined once here:
 * its fields, comparison, carry-forward fields and trend metric (D17).
 */
export const MEASURES = ['reps', 'time', 'distance_time'] as const;

export type Measure = (typeof MEASURES)[number];

/** New exercises record reps, with weight optional on every set. */
export const DEFAULT_MEASURE: Measure = 'reps';

interface SetValues {
  weightKg?: number | null;
  reps?: number | null;
  distanceMeters?: number | null;
  durationMs?: number | null;
}

type SetField = keyof SetValues;

interface MeasureField {
  key: SetField;
  optional: boolean;
}

type TrendMetric = 'estimated_1rm_or_reps' | 'longest_time' | 'speed';

interface MeasureDefinition {
  label: string;
  /** Inputs in display order; weight is optional on every measure. */
  fields: readonly MeasureField[];
  /** Decision values copied to later pending sets; result values never carry. */
  carryForwardFields: readonly SetField[];
  trendMetric: TrendMetric;
  /** The set's value on the trend metric, or null when the set lacks it. */
  score: (set: SetValues) => number | null;
}

const optionalWeight: MeasureField = { key: 'weightKg', optional: true };

function positive(value: number | null | undefined): number | null {
  return value != null && value > 0 ? value : null;
}

function estimateOneRepMax(weightKg: number, reps: number): number {
  return Math.round(weightKg * (1 + reps / 30) * 100) / 100;
}

export const MEASURE_DEFINITIONS: Record<Measure, MeasureDefinition> = {
  reps: {
    label: 'Reps',
    fields: [{ key: 'reps', optional: false }, optionalWeight],
    carryForwardFields: ['weightKg'],
    trendMetric: 'estimated_1rm_or_reps',
    score: set => {
      const reps = positive(set.reps);
      const weightKg = positive(set.weightKg);

      if (reps === null) {
        return null;
      }

      return weightKg === null ? reps : estimateOneRepMax(weightKg, reps);
    }
  },
  time: {
    label: 'Time',
    fields: [{ key: 'durationMs', optional: false }, optionalWeight],
    carryForwardFields: ['weightKg'],
    trendMetric: 'longest_time',
    score: set => positive(set.durationMs)
  },
  distance_time: {
    label: 'Distance and time',
    fields: [
      { key: 'distanceMeters', optional: false },
      { key: 'durationMs', optional: false },
      optionalWeight
    ],
    carryForwardFields: ['distanceMeters', 'weightKg'],
    trendMetric: 'speed',
    score: set => {
      const distanceMeters = positive(set.distanceMeters);
      const durationMs = positive(set.durationMs);

      if (distanceMeters === null || durationMs === null) {
        return null;
      }

      return distanceMeters / (durationMs / 1000);
    }
  }
};

/**
 * Orders two sets of one measure by its trend metric: positive when `a` is
 * better, negative when `b` is, zero when equal. A set without a score ranks
 * below any set with one.
 */
export function compareSets(measure: Measure, a: SetValues, b: SetValues) {
  const { score } = MEASURE_DEFINITIONS[measure];

  return (score(a) ?? -Infinity) - (score(b) ?? -Infinity) || 0;
}

/** A workout's trend value for one exercise: the score of its best set. */
export function trendValue(
  measure: Measure,
  sets: readonly SetValues[]
): number | null {
  const scores = sets
    .map(MEASURE_DEFINITIONS[measure].score)
    .filter(score => score !== null);

  return scores.length > 0 ? Math.max(...scores) : null;
}
