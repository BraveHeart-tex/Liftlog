import {
  getCalendarMonths,
  getJumpToDateTarget,
  getMarkedDatesForMonth,
  getMonthIndexForDate,
  getWorkoutMarksByMonth,
  isDateInMonth
} from '@/src/features/workouts/history/calendar/workout-log-calendar.helpers';
import { toLocalDateKey } from '@/src/lib/utils/date.utils';

// Consecutive calendar day keys computed in UTC, which has no daylight saving.
function consecutiveDateKeys(firstDateKey: string, count: number): string[] {
  const start = Date.parse(`${firstDateKey}T00:00:00Z`);

  return Array.from({ length: count }, (_, index) =>
    new Date(start + index * 86_400_000).toISOString().slice(0, 10)
  );
}

test('getCalendarMonths lays out six Monday-first weeks without skipping or repeating the spring-forward day', () => {
  const months = getCalendarMonths('2026-03-15', 1);

  expect(months.map(month => month.monthKey)).toEqual(['2026-02', '2026-03']);

  const march = months[1];

  expect(march.dateKey).toBe('2026-03-01');
  expect(march.days.map(day => day.dateKey)).toEqual(
    consecutiveDateKeys('2026-02-23', 42)
  );
  expect(march.days.map(day => day.dayOfMonth)).toEqual(
    march.days.map(day => Number(day.dateKey.slice(8)))
  );
  expect(
    march.days.filter(day => day.isInMonth).map(day => day.dateKey)
  ).toEqual(consecutiveDateKeys('2026-03-01', 31));
});

test('getCalendarMonths does not repeat the fall-back day', () => {
  const [november] = getCalendarMonths('2026-11-24', 0);

  expect(november.days.map(day => day.dateKey)).toEqual(
    consecutiveDateKeys('2026-10-26', 42)
  );
});

test('getMonthIndexForDate finds the month of a date key, falling back to the first month', () => {
  const months = getCalendarMonths('2026-03-15', 1);

  expect(getMonthIndexForDate(months, '2026-02-10')).toBe(0);
  expect(getMonthIndexForDate(months, '2026-03-31')).toBe(1);
  expect(getMonthIndexForDate(months, '2025-01-01')).toBe(0);
});

test('a late-evening workout is marked on its local day, not the next UTC day', () => {
  const startedAt = Date.UTC(2026, 2, 9, 3, 30);
  const dateKey = toLocalDateKey(startedAt);
  const [march] = getCalendarMonths('2026-03-08', 0);

  expect(dateKey).toBe('2026-03-08');
  expect(isDateInMonth({ dateKey, monthKey: march.monthKey })).toBe(true);
  expect(march.days.find(day => day.dateKey === dateKey)).toEqual({
    dateKey,
    dayOfMonth: 8,
    isInMonth: true
  });

  const markedDates = getMarkedDatesForMonth({
    selectedDateKey: dateKey,
    workoutMarks: [{ dateKey, count: 4 }],
    primaryColor: 'primary',
    primaryForegroundColor: 'foreground'
  });

  expect(Object.keys(markedDates)).toEqual(['2026-03-08']);
  expect(markedDates[dateKey].selected).toBe(true);
  expect(markedDates[dateKey].dots).toHaveLength(3);
});

test('isDateInMonth rejects a date key from another month', () => {
  expect(isDateInMonth({ dateKey: '2026-04-01', monthKey: '2026-03' })).toBe(
    false
  );
});

// Catches the jump-to-date sheet dropping a month's marks or ordering them out of day order.
test('getWorkoutMarksByMonth marks each day with workouts in its own month, in day order', () => {
  const marksByMonth = getWorkoutMarksByMonth(
    new Map([
      ['2026-12-09', 1],
      ['2026-12-01', 2],
      ['2026-11-30', 1]
    ])
  );

  expect(Object.fromEntries(marksByMonth)).toEqual({
    '2026-12': [
      { dateKey: '2026-12-01', count: 2 },
      { dateKey: '2026-12-09', count: 1 }
    ],
    '2026-11': [{ dateKey: '2026-11-30', count: 1 }]
  });

  const [december] = getCalendarMonths('2026-12-11', 0);
  const markedDates = getMarkedDatesForMonth({
    selectedDateKey: '',
    workoutMarks: marksByMonth.get(december.monthKey) ?? [],
    primaryColor: 'primary',
    primaryForegroundColor: 'foreground'
  });

  expect(Object.keys(markedDates)).toEqual(['2026-12-01', '2026-12-09']);
  expect(markedDates['2026-12-01'].dots).toHaveLength(2);
  expect(markedDates['2026-12-09'].selected).toBeUndefined();
});

// Catches a tap on today or a marked day asking to log a workout, or an empty day jumping.
test('getJumpToDateTarget sends today to its page, marked days to their section and asks for empty days', () => {
  const workoutCountByDateKey = new Map([
    ['2026-12-09', 1],
    ['2026-12-11', 1]
  ]);

  expect(
    getJumpToDateTarget({
      dateKey: '2026-12-11',
      todayKey: '2026-12-11',
      workoutCountByDateKey
    })
  ).toBe('today');
  expect(
    getJumpToDateTarget({
      dateKey: '2026-12-09',
      todayKey: '2026-12-11',
      workoutCountByDateKey
    })
  ).toBe('date-section');
  expect(
    getJumpToDateTarget({
      dateKey: '2026-12-01',
      todayKey: '2026-12-11',
      workoutCountByDateKey
    })
  ).toBe('empty-day');
});
