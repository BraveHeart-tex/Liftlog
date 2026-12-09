export interface Attempt {
  id: string;
  weight: number;
  reps: number;
  confirmed: boolean;
}

export interface PastSet {
  weight: number;
  reps: number;
}

export interface Lift {
  id: string;
  name: string;
  last: PastSet[];
  restSeconds: number;
  supersetId?: string;
  attempts: Attempt[];
}

let nextAttemptId = 0;

function attempt(weight: number, reps: number, confirmed = false): Attempt {
  nextAttemptId += 1;

  return { id: `attempt-${nextAttemptId}`, weight, reps, confirmed };
}

// Synthetic sample workout for the prototype.
export function createSampleLifts(): Lift[] {
  return [
    {
      id: 'bench',
      name: 'Bench Press',
      last: [
        { weight: 80, reps: 8 },
        { weight: 80, reps: 8 },
        { weight: 80, reps: 7 }
      ],
      restSeconds: 150,
      attempts: [
        attempt(82.5, 8, true),
        attempt(82.5, 7, true),
        attempt(82.5, 7)
      ]
    },
    {
      id: 'ohp',
      name: 'Overhead Press',
      last: [
        { weight: 50, reps: 8 },
        { weight: 50, reps: 7 },
        { weight: 50, reps: 6 }
      ],
      restSeconds: 120,
      attempts: [attempt(50, 8), attempt(50, 7), attempt(50, 6)]
    },
    {
      id: 'lateral',
      name: 'Lateral Raise',
      last: [
        { weight: 12, reps: 15 },
        { weight: 12, reps: 14 }
      ],
      restSeconds: 60,
      supersetId: 'a',
      attempts: [attempt(12, 15), attempt(12, 14)]
    },
    {
      id: 'fly',
      name: 'Cable Fly',
      last: [
        { weight: 18, reps: 12 },
        { weight: 18, reps: 12 }
      ],
      restSeconds: 60,
      supersetId: 'a',
      attempts: [attempt(18, 12), attempt(18, 12)]
    },
    {
      id: 'pushdown',
      name: 'Triceps Pushdown',
      last: [
        { weight: 30, reps: 12 },
        { weight: 30, reps: 12 },
        { weight: 30, reps: 10 },
        { weight: 30, reps: 10 }
      ],
      restSeconds: 75,
      attempts: [
        attempt(30, 12),
        attempt(30, 12),
        attempt(30, 10),
        attempt(30, 10)
      ]
    }
  ];
}

// A page row: one lift, or every lift of a superset.
export interface LiftGroup {
  id: string;
  lifts: Lift[];
}

export function groupLifts(lifts: Lift[]): LiftGroup[] {
  const groups: LiftGroup[] = [];

  for (const lift of lifts) {
    const previous = groups[groups.length - 1];

    if (
      lift.supersetId !== undefined &&
      previous?.lifts[0]?.supersetId === lift.supersetId
    ) {
      previous.lifts.push(lift);
    } else {
      groups.push({
        id: lift.supersetId ? `superset-${lift.supersetId}` : lift.id,
        lifts: [lift]
      });
    }
  }

  return groups;
}

function updateLift(
  lifts: Lift[],
  liftId: string,
  update: (lift: Lift) => Lift
) {
  return lifts.map(lift => (lift.id === liftId ? update(lift) : lift));
}

export function toggleAttempt(
  lifts: Lift[],
  liftId: string,
  attemptId: string
) {
  return updateLift(lifts, liftId, lift => ({
    ...lift,
    attempts: lift.attempts.map(item =>
      item.id === attemptId ? { ...item, confirmed: !item.confirmed } : item
    )
  }));
}

// D5: a weight change carries to later pending attempts that held the same weight.
export function setAttemptWeight(
  lifts: Lift[],
  liftId: string,
  attemptId: string,
  weight: number
) {
  return updateLift(lifts, liftId, lift => {
    const index = lift.attempts.findIndex(item => item.id === attemptId);
    const previous = lift.attempts[index]?.weight;

    return {
      ...lift,
      attempts: lift.attempts.map((item, itemIndex) => {
        if (itemIndex === index) {
          return { ...item, weight };
        }

        const follows =
          itemIndex > index && !item.confirmed && item.weight === previous;

        return follows ? { ...item, weight } : item;
      })
    };
  });
}

export function setAttemptReps(
  lifts: Lift[],
  liftId: string,
  attemptId: string,
  reps: number
) {
  return updateLift(lifts, liftId, lift => ({
    ...lift,
    attempts: lift.attempts.map(item =>
      item.id === attemptId ? { ...item, reps } : item
    )
  }));
}

export function addAttempt(lifts: Lift[], liftId: string) {
  return updateLift(lifts, liftId, lift => {
    const source = lift.attempts[lift.attempts.length - 1];

    return {
      ...lift,
      attempts: [
        ...lift.attempts,
        attempt(source?.weight ?? 0, source?.reps ?? 0)
      ]
    };
  });
}

export function removeAttempt(
  lifts: Lift[],
  liftId: string,
  attemptId: string
) {
  return updateLift(lifts, liftId, lift => ({
    ...lift,
    attempts: lift.attempts.filter(item => item.id !== attemptId)
  }));
}

export function countPending(lifts: Lift[]) {
  return lifts.reduce(
    (total, lift) =>
      total + lift.attempts.filter(item => !item.confirmed).length,
    0
  );
}

export function dropPending(lifts: Lift[]) {
  return lifts
    .map(lift => ({
      ...lift,
      attempts: lift.attempts.filter(item => item.confirmed)
    }))
    .filter(lift => lift.attempts.length > 0);
}

export function formatWeight(weight: number) {
  return Number.isInteger(weight) ? String(weight) : weight.toFixed(1);
}

export function formatClock(totalSeconds: number) {
  const safe = Math.max(0, Math.round(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;

  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function formatSet(set: PastSet) {
  return `${formatWeight(set.weight)} × ${set.reps}`;
}

// The compact difference from last time, shown after a set is confirmed.
export function formatSetDelta(set: PastSet, last: PastSet | undefined) {
  if (!last) {
    return null;
  }

  const parts: string[] = [];
  const weight = set.weight - last.weight;
  const reps = set.reps - last.reps;

  if (weight !== 0) {
    parts.push(`${weight > 0 ? '+' : '−'}${formatWeight(Math.abs(weight))} kg`);
  }

  if (reps !== 0) {
    parts.push(
      `${reps > 0 ? '+' : '−'}${Math.abs(reps)} ${Math.abs(reps) === 1 ? 'rep' : 'reps'}`
    );
  }

  return parts.length > 0 ? parts.join(' · ') : null;
}
