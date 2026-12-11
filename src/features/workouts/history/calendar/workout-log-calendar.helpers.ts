import {
  CALENDAR_COLUMNS,
  CALENDAR_ROWS
} from '@/src/features/workouts/history/calendar/workout-log-calendar.constants';
import type {
  CalendarDateMark,
  CalendarDay,
  CalendarMarkedDates,
  CalendarMonth
} from '@/src/features/workouts/history/calendar/workout-log-calendar.types';
import { toLocalDateKey } from '@/src/lib/utils/date.utils';

function parseDateKey(dateKey: string): Date {
  const [year, month, day] = dateKey.split('-').map(Number);

  return new Date(year, month - 1, day);
}

function toMonthKey(date: Date): string {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');

  return `${year}-${month}`;
}

function getMonthDateKey(date: Date): string {
  return `${toMonthKey(date)}-01`;
}

function addMonths(date: Date, offset: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + offset, 1);
}

function getMonthTitle(date: Date): string {
  return new Intl.DateTimeFormat(undefined, {
    month: 'long',
    year: 'numeric'
  }).format(date);
}

function getCalendarDaysForMonth(monthDate: Date): CalendarDay[] {
  const firstDayOfMonth = new Date(
    monthDate.getFullYear(),
    monthDate.getMonth(),
    1
  );
  const mondayBasedWeekday = (firstDayOfMonth.getDay() + 6) % 7;
  const firstVisibleDate = new Date(firstDayOfMonth);

  firstVisibleDate.setDate(firstVisibleDate.getDate() - mondayBasedWeekday);

  return Array.from(
    { length: CALENDAR_COLUMNS * CALENDAR_ROWS },
    (_, index) => {
      const date = new Date(firstVisibleDate);

      date.setDate(firstVisibleDate.getDate() + index);

      return {
        dateKey: toLocalDateKey(date.getTime()),
        dayOfMonth: date.getDate(),
        isInMonth: date.getMonth() === monthDate.getMonth()
      };
    }
  );
}

const MAX_CACHED_CALENDAR_MODELS = 4;
const calendarMonthsCache = new Map<string, CalendarMonth[]>();

export function getCalendarMonths(
  todayKey: string,
  pastMonthRange: number
): CalendarMonth[] {
  const cacheKey = `${todayKey.slice(0, 7)}:${pastMonthRange}`;
  const cachedMonths = calendarMonthsCache.get(cacheKey);

  if (cachedMonths) {
    return cachedMonths;
  }

  const currentMonth = parseDateKey(todayKey);

  currentMonth.setDate(1);

  const calendarMonths = Array.from(
    { length: pastMonthRange + 1 },
    (_, index) => {
      const monthDate = addMonths(currentMonth, index - pastMonthRange);

      return {
        dateKey: getMonthDateKey(monthDate),
        days: getCalendarDaysForMonth(monthDate),
        monthKey: toMonthKey(monthDate),
        title: getMonthTitle(monthDate)
      };
    }
  );

  if (calendarMonthsCache.size >= MAX_CACHED_CALENDAR_MODELS) {
    const oldestCacheKey = calendarMonthsCache.keys().next().value;

    if (oldestCacheKey !== undefined) {
      calendarMonthsCache.delete(oldestCacheKey);
    }
  }

  calendarMonthsCache.set(cacheKey, calendarMonths);

  return calendarMonths;
}

export function getMonthIndexForDate(
  calendarMonths: CalendarMonth[],
  dateKey: string
): number {
  const monthKey = dateKey.slice(0, 7);
  const monthIndex = calendarMonths.findIndex(
    month => month.monthKey === monthKey
  );

  return monthIndex >= 0 ? monthIndex : 0;
}

export function getMarkedDatesForMonth({
  selectedDateKey,
  workoutMarks,
  primaryColor,
  primaryForegroundColor
}: {
  selectedDateKey: string;
  workoutMarks: CalendarDateMark[];
  primaryColor: string;
  primaryForegroundColor: string;
}): CalendarMarkedDates {
  const markedDates: CalendarMarkedDates = {};

  for (const { dateKey, count } of workoutMarks) {
    markedDates[dateKey] = {
      dots: Array.from({ length: Math.min(count, 3) }, (_, index) => ({
        key: `${dateKey}-${index}`,
        color: primaryColor,
        selectedDotColor: primaryForegroundColor
      }))
    };
  }

  if (selectedDateKey) {
    markedDates[selectedDateKey] = {
      ...(markedDates[selectedDateKey] ?? {}),
      selected: true
    };
  }

  return markedDates;
}

export function isDateInMonth({
  dateKey,
  monthKey
}: {
  dateKey: string;
  monthKey: string;
}): boolean {
  return dateKey.startsWith(`${monthKey}-`);
}

/** Groups the days with workouts by month, each month's marks in day order. */
export function getWorkoutMarksByMonth(
  workoutCountByDateKey: Map<string, number>
) {
  const workoutMarksByMonth = new Map<string, CalendarDateMark[]>();

  for (const [dateKey, workoutCount] of workoutCountByDateKey) {
    const monthKey = dateKey.slice(0, 7);
    const workoutMarks = workoutMarksByMonth.get(monthKey) ?? [];

    workoutMarks.push({ dateKey, count: workoutCount });
    workoutMarksByMonth.set(monthKey, workoutMarks);
  }

  for (const workoutMarks of workoutMarksByMonth.values()) {
    workoutMarks.sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  }

  return workoutMarksByMonth;
}

type JumpToDateTarget = 'today' | 'date-section' | 'empty-day';

/** Where a day tapped in the jump-to-date sheet leads. */
export function getJumpToDateTarget({
  dateKey,
  todayKey,
  workoutCountByDateKey
}: {
  dateKey: string;
  todayKey: string;
  workoutCountByDateKey: Map<string, number>;
}): JumpToDateTarget {
  if (dateKey === todayKey) {
    return 'today';
  }

  return (workoutCountByDateKey.get(dateKey) ?? 0) > 0
    ? 'date-section'
    : 'empty-day';
}
