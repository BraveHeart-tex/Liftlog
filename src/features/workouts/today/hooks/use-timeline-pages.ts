import { useDrizzle } from '@/src/providers/database-provider';
import type { Workout } from '@/src/db/schema';
import {
  countTimelinePagesThroughDate,
  getTimelinePageRowsQuery,
  mapTimelinePageRows
} from '@/src/features/workouts/history/history.repository';
import { resolveTrackingType } from '@/src/features/progress/tracking.domain';
import { useSettings } from '@/src/features/settings/hooks/use-settings';
import { formatCompletedSets } from '@/src/features/workouts/shared/set-display.utils';
import {
  groupTimelinePages,
  type TimelineItem
} from '@/src/features/workouts/today/timeline.utils';
import { useLiveWithFallback } from '@/src/lib/db/use-live-with-fallback.hook';
import { useCallback, useMemo, useState } from 'react';

const TIMELINE_PAGE_BATCH_SIZE = 20;

export interface TimelinePageView {
  workout: Workout;
  setCount: number;
  exercises: { id: string; name: string; setSummary: string | undefined }[];
}

export type TimelineListItem = TimelineItem<TimelinePageView>;

/** Earlier pages before today, read in growing batches as the timeline scrolls. */
export function useTimelinePages(todayDateKey: Workout['dateKey']) {
  const db = useDrizzle();
  const { weightUnit } = useSettings();
  const [pageLimit, setPageLimit] = useState(TIMELINE_PAGE_BATCH_SIZE);
  const result = useLiveWithFallback(
    getTimelinePageRowsQuery(db, todayDateKey, pageLimit),
    [db, todayDateKey, pageLimit]
  );
  const { pages, hasMorePages } = useMemo(
    () => mapTimelinePageRows(result.data, pageLimit),
    [result.data, pageLimit]
  );

  const { items, sectionIndices } = useMemo(
    () =>
      groupTimelinePages<TimelinePageView>(
        pages.map(page => ({
          workout: page.workout,
          setCount: page.setCount,
          exercises: page.exercises.map(
            ({ workoutExercise, exercise, sets }) => ({
              id: workoutExercise.id,
              name: exercise?.name ?? 'Exercise',
              setSummary: formatCompletedSets(
                sets,
                weightUnit,
                resolveTrackingType(exercise?.trackingType)
              )
            })
          )
        }))
      ),
    [pages, weightUnit]
  );

  // A batch past the current one is requested only once the current one has
  // arrived: until then the mapped pages stop at the previous limit.
  const loadMorePages = useCallback(() => {
    if (hasMorePages) {
      setPageLimit(pageLimit + TIMELINE_PAGE_BATCH_SIZE);
    }
  }, [hasMorePages, pageLimit]);

  // A jump to an older date reads every batch up to the one holding its pages.
  const loadPagesThroughDate = useCallback(
    (dateKey: Workout['dateKey']) => {
      const pageCount = countTimelinePagesThroughDate(
        db,
        todayDateKey,
        dateKey
      );
      const batchCount = Math.ceil(pageCount / TIMELINE_PAGE_BATCH_SIZE);

      setPageLimit(limit =>
        Math.max(limit, batchCount * TIMELINE_PAGE_BATCH_SIZE)
      );
    },
    [db, todayDateKey]
  );

  return {
    items,
    sectionIndices,
    hasMorePages,
    loadMorePages,
    loadPagesThroughDate
  };
}
