import {
  compareSets,
  DEFAULT_MEASURE,
  MEASURE_DEFINITIONS,
  MEASURES,
  trendValue
} from '@/src/logbook/exercises/measure.domain';
import assert from 'node:assert/strict';

test('the three measures and the reps default', () => {
  assert.deepEqual(MEASURES, ['reps', 'time', 'distance_time']);
  assert.equal(DEFAULT_MEASURE, 'reps');
});

// Catches a measure that drops optional weight, makes weight required, or
// carries a result value (reps, time) forward.
test.each([
  ['reps', ['reps', 'weightKg'], ['weightKg']],
  ['time', ['durationMs', 'weightKg'], ['weightKg']],
  [
    'distance_time',
    ['distanceMeters', 'durationMs', 'weightKg'],
    ['distanceMeters', 'weightKg']
  ]
] as const)('%s fields and carry-forward fields', (measure, fields, carry) => {
  const definition = MEASURE_DEFINITIONS[measure];

  assert.deepEqual(
    definition.fields.map(field => field.key),
    fields
  );
  assert.deepEqual(
    definition.fields.filter(field => field.optional).map(field => field.key),
    ['weightKg']
  );
  assert.deepEqual(definition.carryForwardFields, carry);
});

// Catches the wrong trend metric or comparison for each measure.
test('reps trend on estimated 1RM if weighted, most reps if bodyweight', () => {
  assert.equal(MEASURE_DEFINITIONS.reps.trendMetric, 'estimated_1rm_or_reps');
  assert.equal(
    trendValue('reps', [
      { weightKg: 100, reps: 5 },
      { weightKg: 90, reps: 10 },
      { weightKg: 100, reps: null }
    ]),
    120
  );
  assert.equal(trendValue('reps', [{ reps: 12 }, { reps: 15 }]), 15);
  assert.ok(
    compareSets(
      'reps',
      { weightKg: 90, reps: 10 },
      { weightKg: 100, reps: 5 }
    ) > 0
  );
  assert.ok(compareSets('reps', { reps: 8 }, { reps: 9 }) < 0);
});

test('time trends on the longest time', () => {
  assert.equal(MEASURE_DEFINITIONS.time.trendMetric, 'longest_time');
  assert.equal(
    trendValue('time', [{ durationMs: 45_000 }, { durationMs: 60_000 }]),
    60_000
  );
  assert.ok(compareSets('time', { durationMs: 60_000 }, { durationMs: 1 }) > 0);
});

test('distance and time trends on speed', () => {
  assert.equal(MEASURE_DEFINITIONS.distance_time.trendMetric, 'speed');
  assert.equal(
    trendValue('distance_time', [
      { distanceMeters: 5000, durationMs: 1_500_000 },
      { distanceMeters: 1000, durationMs: 250_000 },
      { distanceMeters: 1000, durationMs: 0 }
    ]),
    4
  );
  assert.ok(
    compareSets(
      'distance_time',
      { distanceMeters: 1000, durationMs: 250_000 },
      { distanceMeters: 5000, durationMs: 1_500_000 }
    ) > 0
  );
});

test('sets without a score rank lowest and have no trend value', () => {
  assert.equal(trendValue('time', [{ weightKg: 20 }]), null);
  assert.equal(compareSets('time', {}, {}), 0);
  assert.ok(compareSets('time', {}, { durationMs: 1 }) < 0);
});
