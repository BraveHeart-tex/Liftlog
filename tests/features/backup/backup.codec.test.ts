import {
  BackupValidationError,
  migrateBackupToCurrent,
  parseBackupEnvelope,
  parseBackupJson,
  parseSupportedBackup,
  serializeBackup
} from '@/src/features/backup/backup.codec';
import type { LiftLogBackupV4 } from '@/src/features/backup/backup.types';
import assert from 'node:assert/strict';
import { createBackup } from '@/tests/support/factories';

const backup = createBackup({
  data: {
    exercises: [
      {
        id: 'exercise-1',
        name: 'Squat',
        normalizedName: 'squat',
        trackingType: 'weight_reps',
        isCustom: 0,
        isArchived: 0,
        createdAt: 1
      }
    ]
  },
  settings: { restTimerNotificationsEnabled: true }
});

const legacyExercises = backup.data.exercises.map(exercise => ({
  ...exercise,
  equipment: 'barbell',
  primaryMuscles: '["quads"]',
  secondaryMuscles: null
}));

test('serializes and parses a supported backup envelope', () => {
  assert.deepEqual(parseBackupJson(serializeBackup(backup)), backup);
});

test('exports exercises without muscles or equipment', () => {
  const exported = JSON.parse(serializeBackup(backup)) as LiftLogBackupV4;

  assert.equal(exported.schemaVersion, 4);
  assert.deepEqual(Object.keys(exported.data.exercises[0]!).sort(), [
    'createdAt',
    'id',
    'isArchived',
    'isCustom',
    'name',
    'normalizedName',
    'trackingType'
  ]);
});

// Catches a new Backup carrying step settings or the previous version number.
test('writes version 4 backups without step settings', () => {
  const written = JSON.parse(serializeBackup(backup));

  assert.equal(written.schemaVersion, 4);
  assert.deepEqual(Object.keys(written.data.settings).sort(), [
    'restTimerDuration',
    'restTimerNotificationsEnabled',
    'restTimerPresets',
    'weightUnit'
  ]);
});

// Catches older backups failing to import, or their step settings surviving it.
test('imports a version 3 backup carrying step settings', () => {
  const versionThree = {
    ...linkedBackup,
    schemaVersion: 3,
    data: {
      ...linkedBackup.data,
      settings: {
        ...linkedBackup.data.settings,
        healthConnectStepsEnabled: true,
        stepGoal: 15000
      }
    }
  };

  const migrated = parseBackupJson(JSON.stringify(versionThree));

  assert.equal(migrated.schemaVersion, 4);
  assert.deepEqual(migrated.data, linkedBackup.data);
});

test('rejects unrelated and future envelopes', () => {
  assert.throws(
    () => parseBackupEnvelope({ ...backup, format: 'other' }),
    (error: unknown) =>
      error instanceof BackupValidationError &&
      error.category === 'unrelated-file'
  );
  assert.throws(
    () => parseBackupEnvelope({ ...backup, schemaVersion: 5 }),
    (error: unknown) =>
      error instanceof BackupValidationError &&
      error.category === 'unsupported-version'
  );
});

test('migrates version 1 backups with rest notifications disabled', () => {
  const versionOne = {
    ...backup,
    schemaVersion: 1,
    data: {
      ...backup.data,
      exercises: legacyExercises,
      settings: {
        ...backup.data.settings,
        restTimerNotificationsEnabled: undefined
      }
    }
  };

  const migrated = parseBackupJson(JSON.stringify(versionOne));

  assert.equal(migrated.schemaVersion, 4);
  assert.equal(migrated.data.settings.restTimerNotificationsEnabled, false);
});

test('keeps the source version while migrating a version 1 envelope', () => {
  const versionOne = {
    ...backup,
    schemaVersion: 1,
    data: {
      ...backup.data,
      exercises: legacyExercises,
      settings: {
        ...backup.data.settings,
        restTimerNotificationsEnabled: undefined
      }
    }
  };

  const parsed = parseSupportedBackup(versionOne);

  assert.equal(parsed.schemaVersion, 1);
  assert.equal(
    migrateBackupToCurrent(parsed).data.settings.restTimerNotificationsEnabled,
    false
  );
});

const templateWorkout = {
  id: 'workout-1',
  name: 'Push',
  status: 'completed',
  startedAt: 1,
  dateKey: '2026-09-05',
  completedAt: 2,
  notes: null,
  sourceSnapshot: null,
  sourceWorkoutId: null,
  templateId: 'template-1'
};
const linkedBackup = createBackup({
  data: {
    workouts: [templateWorkout],
    workoutTemplates: [
      {
        id: 'template-1',
        name: 'Push',
        sourceWorkoutId: null,
        createdAt: 1,
        updatedAt: 1
      }
    ]
  }
});

test('round-trips the workout template link in version 4', () => {
  const parsed = parseBackupJson(serializeBackup(linkedBackup));

  assert.equal(parsed.data.workouts[0]?.templateId, 'template-1');
  assert.deepEqual(parsed, linkedBackup);
});

test('migrates version 1 and 2 workouts with a null template link', () => {
  for (const schemaVersion of [1, 2]) {
    const { templateId: _templateId, ...unlinkedWorkout } = templateWorkout;
    const olderBackup = {
      ...linkedBackup,
      schemaVersion,
      data: { ...linkedBackup.data, workouts: [unlinkedWorkout] }
    };

    const migrated = parseBackupJson(JSON.stringify(olderBackup));

    assert.equal(migrated.schemaVersion, 4);
    assert.equal(migrated.data.workouts[0]?.templateId, null);
  }
});

const versionThreeBackup = {
  ...linkedBackup,
  schemaVersion: 3,
  data: {
    ...linkedBackup.data,
    exercises: legacyExercises,
    workoutExercises: [
      {
        id: 'workout-exercise-1',
        workoutId: 'workout-1',
        exerciseId: 'exercise-1',
        order: 0,
        supersetId: null,
        notes: null,
        sourceWorkoutExerciseId: null
      }
    ],
    sets: [
      {
        id: 'set-1',
        workoutExerciseId: 'workout-exercise-1',
        order: 0,
        weightKg: 100,
        reps: 5,
        distanceMeters: null,
        durationMs: null,
        durationSeconds: null,
        rpe: 8,
        status: 'completed',
        completedAt: 2,
        sourceSetId: null
      }
    ]
  }
};

test('imports a version 3 backup with its effort ratings, muscles and equipment ignored', () => {
  const migrated = parseBackupJson(JSON.stringify(versionThreeBackup));

  assert.equal(migrated.schemaVersion, 4);
  assert.deepEqual(migrated.data.exercises, backup.data.exercises);
  assert.equal(migrated.data.workouts[0]?.templateId, 'template-1');
  assert.equal(migrated.data.sets.length, 1);
  assert.equal(migrated.data.sets[0]?.reps, 5);
  assert.equal('rpe' in migrated.data.sets[0]!, false);
});

test('imports a version 3 reps-and-time exercise as reps with its sets kept', () => {
  const migrated = parseBackupJson(
    JSON.stringify({
      ...versionThreeBackup,
      data: {
        ...versionThreeBackup.data,
        exercises: [
          { ...versionThreeBackup.data.exercises[0], trackingType: 'reps_time' }
        ],
        sets: [
          {
            ...versionThreeBackup.data.sets[0],
            weightKg: null,
            reps: 12,
            durationMs: 40_000
          }
        ]
      }
    })
  );

  assert.equal(migrated.data.exercises[0]?.trackingType, 'reps');
  assert.equal(migrated.data.sets[0]?.reps, 12);
});

test('rejects a version 4 reps-and-time exercise', () => {
  assert.throws(
    () =>
      parseBackupEnvelope({
        ...backup,
        data: {
          ...backup.data,
          exercises: [
            { ...backup.data.exercises[0], trackingType: 'reps_time' }
          ]
        }
      }),
    (error: unknown) =>
      error instanceof BackupValidationError &&
      error.category === 'invalid-backup'
  );
});

test('rejects a version 3 backup with an invalid effort rating or equipment', () => {
  const invalidBackups = [
    {
      ...versionThreeBackup,
      data: {
        ...versionThreeBackup.data,
        sets: [{ ...versionThreeBackup.data.sets[0], rpe: 11 }]
      }
    },
    {
      ...versionThreeBackup,
      data: {
        ...versionThreeBackup.data,
        exercises: [{ ...versionThreeBackup.data.exercises[0], equipment: 1 }]
      }
    }
  ];

  for (const invalid of invalidBackups) {
    assert.throws(
      () => parseBackupEnvelope(invalid),
      (error: unknown) =>
        error instanceof BackupValidationError &&
        error.category === 'invalid-backup'
    );
  }
});

test('rejects a version 4 workout linked to a missing template', () => {
  assert.throws(
    () =>
      parseBackupEnvelope({
        ...linkedBackup,
        data: { ...linkedBackup.data, workoutTemplates: [] }
      }),
    (error: unknown) =>
      error instanceof BackupValidationError &&
      error.category === 'invalid-backup'
  );
});

test('requires a boolean rest notification preference from version 2', () => {
  for (const value of [undefined, null, 'true', 1]) {
    const invalid = {
      ...backup,
      data: {
        ...backup.data,
        settings: {
          ...backup.data.settings,
          restTimerNotificationsEnabled: value
        }
      }
    };

    assert.throws(
      () => parseBackupEnvelope(invalid),
      (error: unknown) =>
        error instanceof BackupValidationError &&
        error.category === 'invalid-backup'
    );
  }
});

test('serializer validates the current settings payload before writing', () => {
  const invalid = {
    ...backup,
    data: {
      ...backup.data,
      settings: {
        ...backup.data.settings,
        restTimerNotificationsEnabled: undefined
      }
    }
  };

  assert.throws(() => serializeBackup(invalid as unknown as LiftLogBackupV4));
});

test('rejects dangling relationships and duplicate active exercise names', () => {
  assert.throws(() =>
    parseBackupEnvelope({
      ...backup,
      data: {
        ...backup.data,
        workouts: [{ id: 'workout-1' }],
        workoutExercises: [
          { id: 'join-1', workoutId: 'missing', exerciseId: 'exercise-1' }
        ]
      }
    })
  );
  assert.throws(() =>
    parseBackupEnvelope({
      ...backup,
      data: {
        ...backup.data,
        exercises: [
          backup.data.exercises[0],
          { ...backup.data.exercises[0], id: 'exercise-2' }
        ]
      }
    })
  );
});

test('rejects malformed JSON', () => {
  assert.throws(
    () => parseBackupJson('{'),
    (error: unknown) =>
      error instanceof BackupValidationError &&
      error.category === 'invalid-json'
  );
});
