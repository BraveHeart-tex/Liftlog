import type { Workout } from '@/src/db/schema';
import { formatDuration, toLocalDateKey } from '@/src/lib/utils/date.utils';
import { pluralize } from '@/src/lib/utils/string.utils';

const DAY_MS = 24 * 60 * 60 * 1000;
// Longer than any real session, so a workout left open stops counting hours.
const ACTIVE_WORKOUT_DURATION_LIMIT_MS = 12 * 60 * 60 * 1000;

interface TimelineGroupablePage {
  workout: Pick<Workout, 'id' | 'dateKey'>;
}

export type TimelineItem<Page extends TimelineGroupablePage> =
  | {
      type: 'section';
      key: string;
      dateKey: Workout['dateKey'];
      workoutCount: number;
    }
  | {
      type: 'page';
      key: string;
      dateKey: Workout['dateKey'];
      page: Page;
    };

function parseDateKey(dateKey: Workout['dateKey']) {
  const [year, month, day] = dateKey.split('-').map(Number);

  return { year, month, day };
}

function toLocalDate(dateKey: Workout['dateKey']) {
  const { year, month, day } = parseDateKey(dateKey);

  return new Date(year, month - 1, day);
}

// Calendar days between two date keys, independent of daylight saving shifts.
function getDaysBetween(
  fromDateKey: Workout['dateKey'],
  toDateKey: Workout['dateKey']
) {
  const from = parseDateKey(fromDateKey);
  const to = parseDateKey(toDateKey);

  return Math.round(
    (Date.UTC(to.year, to.month - 1, to.day) -
      Date.UTC(from.year, from.month - 1, from.day)) /
      DAY_MS
  );
}

/** Groups earlier pages, already ordered by day, under one date section per day. */
export function groupTimelinePages<Page extends TimelineGroupablePage>(
  pages: Page[]
) {
  const items: TimelineItem<Page>[] = [];
  const sectionIndices: number[] = [];
  const sections: Extract<TimelineItem<Page>, { type: 'section' }>[] = [];

  for (const page of pages) {
    const { dateKey } = page.workout;
    let section = sections.at(-1);

    if (section?.dateKey !== dateKey) {
      section = {
        type: 'section',
        key: `section-${dateKey}`,
        dateKey,
        workoutCount: 0
      };
      sections.push(section);
      sectionIndices.push(items.length);
      items.push(section);
    }

    section.workoutCount += 1;
    items.push({ type: 'page', key: page.workout.id, dateKey, page });
  }

  return { items, sectionIndices };
}

export function formatTimelineSectionDate(
  dateKey: Workout['dateKey'],
  todayDateKey: Workout['dateKey']
) {
  const isCurrentYear =
    parseDateKey(dateKey).year === parseDateKey(todayDateKey).year;

  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: isCurrentYear ? undefined : 'numeric'
  }).format(toLocalDate(dateKey));
}

/** How long the workout in progress has run, or its start date once it was left open. */
export function formatActiveWorkoutTime(
  startedAt: Workout['startedAt'],
  now: number
) {
  if (now - startedAt < ACTIVE_WORKOUT_DURATION_LIMIT_MS) {
    return formatDuration({ startedAt, completedAt: now });
  }

  return `Started ${formatTimelineSectionDate(
    toLocalDateKey(startedAt),
    toLocalDateKey(now)
  )}`;
}

export function formatTimelineDayLabel(
  dateKey: Workout['dateKey'],
  todayDateKey: Workout['dateKey'],
  workoutCount: number
) {
  const daysAgo = getDaysBetween(dateKey, todayDateKey);
  const dayLabel = daysAgo === 1 ? 'Yesterday' : `${daysAgo} days ago`;

  return workoutCount > 1
    ? `${dayLabel} · ${pluralize(workoutCount, 'workout')}`
    : dayLabel;
}

export function formatTimelineMonth(
  dateKey: Workout['dateKey'],
  todayDateKey: Workout['dateKey']
) {
  const isCurrentYear =
    parseDateKey(dateKey).year === parseDateKey(todayDateKey).year;

  return new Intl.DateTimeFormat(undefined, {
    month: 'long',
    year: isCurrentYear ? undefined : 'numeric'
  }).format(toLocalDate(dateKey));
}

/** A workout block's meta line: start time · duration · completed sets. */
export function formatWorkoutBlockMeta(
  workout: Pick<Workout, 'startedAt' | 'completedAt'>,
  setCount: number
) {
  return [
    new Intl.DateTimeFormat(undefined, {
      hour: '2-digit',
      minute: '2-digit'
    }).format(new Date(workout.startedAt)),
    formatDuration({
      startedAt: workout.startedAt,
      completedAt: workout.completedAt
    }),
    pluralize(setCount, 'set')
  ].join(' · ');
}
