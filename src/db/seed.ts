import type { DrizzleDb } from '@/src/db';
import { appMeta, exercises, type NewExercise } from '@/src/db/schema';
import { normalizeExerciseName } from '@/src/features/exercises/exercise-name.utils';
import { rebuildPersonalRecordsForExercise } from '@/src/features/progress/progress.repository';
import { and, eq } from 'drizzle-orm';

const HAS_SEEDED_KEY = 'has_seeded';
const LEGACY_EXERCISE_SEED_VERSION_KEY = 'exercise_seed_version';
const PLANK_DURATION_TRACKING_SEED_KEY = 'plank_duration_tracking_seed_version';
const PLANK_DURATION_TRACKING_SEED_VERSION = '1';

const createSeedExercises = (): NewExercise[] => [
  {
    name: 'Bench Press',
    isCustom: 0,
    isArchived: 0
  },
  {
    name: 'Incline Bench Press',
    isCustom: 0,
    isArchived: 0
  },
  {
    name: 'Overhead Press',
    isCustom: 0,
    isArchived: 0
  },
  {
    name: 'Dumbbell Shoulder Press',
    isCustom: 0,
    isArchived: 0
  },
  {
    name: 'Lateral Raise',
    isCustom: 0,
    isArchived: 0
  },
  {
    name: 'Tricep Pushdown',
    isCustom: 0,
    isArchived: 0
  },
  {
    name: 'Skull Crushers',
    isCustom: 0,
    isArchived: 0
  },
  {
    name: 'Barbell Row',
    isCustom: 0,
    isArchived: 0
  },
  {
    name: 'Dumbbell Row',
    isCustom: 0,
    isArchived: 0
  },
  {
    name: 'Pull Up',
    isCustom: 0,
    isArchived: 0
  },
  {
    name: 'Lat Pulldown',
    isCustom: 0,
    isArchived: 0
  },
  {
    name: 'Face Pull',
    isCustom: 0,
    isArchived: 0
  },
  {
    name: 'Bicep Curl',
    isCustom: 0,
    isArchived: 0
  },
  {
    name: 'Hammer Curl',
    isCustom: 0,
    isArchived: 0
  },
  {
    name: 'Chest-Supported Row',
    isCustom: 0,
    isArchived: 0
  },
  {
    name: 'Seated Cable Row',
    isCustom: 0,
    isArchived: 0
  },
  {
    name: 'Dips',
    isCustom: 0,
    isArchived: 0
  },
  {
    name: 'Back Squat',
    isCustom: 0,
    isArchived: 0
  },
  {
    name: 'Front Squat',
    isCustom: 0,
    isArchived: 0
  },
  {
    name: 'Deadlift',
    isCustom: 0,
    isArchived: 0
  },
  {
    name: 'Romanian Deadlift',
    isCustom: 0,
    isArchived: 0
  },
  {
    name: 'Hip Thrust',
    isCustom: 0,
    isArchived: 0
  },
  {
    name: 'Leg Press',
    isCustom: 0,
    isArchived: 0
  },
  {
    name: 'Leg Extension',
    isCustom: 0,
    isArchived: 0
  },
  {
    name: 'Leg Curl',
    isCustom: 0,
    isArchived: 0
  },
  {
    name: 'Walking Lunges',
    isCustom: 0,
    isArchived: 0
  },
  {
    name: 'Calf Raise',
    isCustom: 0,
    isArchived: 0
  },
  {
    name: 'Bulgarian Split Squat',
    isCustom: 0,
    isArchived: 0
  },
  {
    name: 'Plank',
    trackingType: 'duration',
    isCustom: 0,
    isArchived: 0
  },
  {
    name: 'Hanging Leg Raise',
    isCustom: 0,
    isArchived: 0
  },
  {
    name: 'Cable Crunch',
    isCustom: 0,
    isArchived: 0
  }
];

function upsertAppMeta(db: DrizzleDb, key: string, value: string): void {
  db.insert(appMeta)
    .values({
      key,
      value
    })
    .onConflictDoUpdate({
      target: appMeta.key,
      set: {
        value
      }
    })
    .run();
}

function runSeedUpgrades(db: DrizzleDb): void {
  const plankDurationSeed = db
    .select()
    .from(appMeta)
    .where(eq(appMeta.key, PLANK_DURATION_TRACKING_SEED_KEY))
    .get();

  if (plankDurationSeed?.value === PLANK_DURATION_TRACKING_SEED_VERSION) {
    return;
  }

  const plank = db
    .select({ id: exercises.id })
    .from(exercises)
    .where(
      and(
        eq(exercises.name, 'Plank'),
        eq(exercises.isCustom, 0),
        eq(exercises.trackingType, 'weight_reps')
      )
    )
    .get();

  if (plank) {
    db.update(exercises)
      .set({ trackingType: 'duration' })
      .where(eq(exercises.id, plank.id))
      .run();
    rebuildPersonalRecordsForExercise(db, plank.id);
  }

  upsertAppMeta(
    db,
    PLANK_DURATION_TRACKING_SEED_KEY,
    PLANK_DURATION_TRACKING_SEED_VERSION
  );
}

export function runSeedIfNeeded(db: DrizzleDb): void {
  const hasSeeded = db
    .select()
    .from(appMeta)
    .where(eq(appMeta.key, HAS_SEEDED_KEY))
    .get();
  const legacySeedMarker = db
    .select()
    .from(appMeta)
    .where(eq(appMeta.key, LEGACY_EXERCISE_SEED_VERSION_KEY))
    .get();

  if (hasSeeded?.value === 'true') {
    runSeedUpgrades(db);

    return;
  }

  if (legacySeedMarker) {
    upsertAppMeta(db, HAS_SEEDED_KEY, 'true');
    runSeedUpgrades(db);

    return;
  }

  db.transaction(tx => {
    tx.insert(exercises)
      .values(
        createSeedExercises().map(exercise => ({
          ...exercise,
          normalizedName: normalizeExerciseName(exercise.name)
        }))
      )
      .run();
    tx.insert(appMeta)
      .values([
        {
          key: HAS_SEEDED_KEY,
          value: 'true'
        },
        {
          key: PLANK_DURATION_TRACKING_SEED_KEY,
          value: PLANK_DURATION_TRACKING_SEED_VERSION
        }
      ])
      .run();
  });
}
