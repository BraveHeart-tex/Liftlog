import {
  formatActiveWorkoutDate,
  formatTimelineDayLabel,
  formatTimelineMonth,
  groupTimelinePages
} from '@/src/features/workouts/today/timeline.utils';

function page(id: string, dateKey: string) {
  return { workout: { id, dateKey } };
}

describe('groupTimelinePages', () => {
  it('puts one date section before each day and keeps page order', () => {
    // Catches same-day pages split into two sections or section indices pointing at pages.
    const { items, sectionIndices } = groupTimelinePages([
      page('morning', '2026-12-10'),
      page('evening', '2026-12-10'),
      page('legs', '2026-12-09')
    ]);

    expect(
      items.map(item =>
        item.type === 'section'
          ? `section ${item.dateKey} ${item.workoutCount}`
          : `page ${item.page.workout.id}`
      )
    ).toEqual([
      'section 2026-12-10 2',
      'page morning',
      'page evening',
      'section 2026-12-09 1',
      'page legs'
    ]);
    expect(sectionIndices).toEqual([0, 3]);
  });
});

describe('formatTimelineDayLabel', () => {
  it('counts calendar days across month, year and daylight saving changes', () => {
    // Catches day counts taken from local timestamps, which drift by an hour around DST.
    expect(formatTimelineDayLabel('2026-12-10', '2026-12-11', 1)).toBe(
      'Yesterday'
    );
    expect(formatTimelineDayLabel('2026-12-10', '2026-12-11', 2)).toBe(
      'Yesterday · 2 workouts'
    );
    expect(formatTimelineDayLabel('2026-12-29', '2027-01-02', 1)).toBe(
      '4 days ago'
    );
    expect(formatTimelineDayLabel('2026-03-28', '2026-03-30', 1)).toBe(
      '2 days ago'
    );
  });
});

describe('formatActiveWorkoutDate', () => {
  it('marks the start date only when the workout did not start today', () => {
    // Catches a workout left open for days showing under today's date.
    const formatDate = (day: number) =>
      new Intl.DateTimeFormat(undefined, {
        weekday: 'short',
        day: 'numeric',
        month: 'short'
      }).format(new Date(2026, 11, day));

    expect(formatActiveWorkoutDate('2026-12-15', '2026-12-15')).toBe(
      formatDate(15)
    );
    expect(formatActiveWorkoutDate('2026-12-12', '2026-12-15')).toBe(
      `Started ${formatDate(12)}`
    );
  });
});

describe('formatTimelineMonth', () => {
  it('names the month and adds the year only outside the current year', () => {
    expect(formatTimelineMonth('2026-11-03', '2026-12-11')).toBe(
      new Intl.DateTimeFormat(undefined, { month: 'long' }).format(
        new Date(2026, 10, 3)
      )
    );
    expect(formatTimelineMonth('2025-11-03', '2026-12-11')).toBe(
      new Intl.DateTimeFormat(undefined, {
        month: 'long',
        year: 'numeric'
      }).format(new Date(2025, 10, 3))
    );
  });
});
