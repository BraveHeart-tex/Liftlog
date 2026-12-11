import { useDrizzle } from '@/src/providers/database-provider';
import {
  buildExerciseHistory,
  getExerciseHistoryQuery,
  mapExerciseHistoryRows
} from '@/src/features/progress/progress.repository';
import { resolveTrackingType } from '@/src/features/progress/tracking.domain';
import { useSettings } from '@/src/features/settings/hooks/use-settings';
import { formatCompletedSets } from '@/src/features/workouts/shared/set-display.utils';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { WorkoutExerciseWithSets } from '@/src/features/workouts/shared/workout-components.types';

type ExerciseHistoryEntry = ReturnType<typeof buildExerciseHistory>[number];

export function useExerciseTrackTab(
  item: WorkoutExerciseWithSets,
  historyBeforeStartedAt?: number,
  historyTemplateId?: string | null
) {
  const db = useDrizzle();
  const { weightUnit } = useSettings();
  const exerciseId = item.workoutExercise.exerciseId;
  const trackingType = resolveTrackingType(item.exercise?.trackingType);
  const [latestHistory, setLatestHistory] = useState<
    ExerciseHistoryEntry | undefined
  >(undefined);
  const [isHistoryLoading, setIsHistoryLoading] = useState(true);
  const isMountedRef = useRef(true);
  const refreshRequestIdRef = useRef(0);

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const refreshHistory = useCallback(async () => {
    const requestId = refreshRequestIdRef.current + 1;

    refreshRequestIdRef.current = requestId;

    try {
      const historyRows = mapExerciseHistoryRows(
        await getExerciseHistoryQuery(db, exerciseId, 1, {
          beforeStartedAt: historyBeforeStartedAt,
          preferredTemplateId: historyTemplateId
        })
      );

      if (!isMountedRef.current || refreshRequestIdRef.current !== requestId) {
        return;
      }

      setLatestHistory(
        buildExerciseHistory(
          historyRows.visibleWorkoutRows,
          historyRows.setRows
        )[0]
      );
      setIsHistoryLoading(false);
    } catch (error) {
      if (!isMountedRef.current || refreshRequestIdRef.current !== requestId) {
        return;
      }

      setIsHistoryLoading(false);
      console.error('Failed to load exercise track history', error);
    }
  }, [db, exerciseId, historyBeforeStartedAt, historyTemplateId]);

  useEffect(() => {
    isMountedRef.current = true;
    setIsHistoryLoading(true);
    void refreshHistory();

    return () => {
      refreshRequestIdRef.current += 1;
    };
  }, [refreshHistory]);

  const historyPreview = useMemo(() => {
    if (!latestHistory) {
      return undefined;
    }

    return {
      completedSetSummary: formatCompletedSets(
        latestHistory.sets,
        weightUnit,
        trackingType
      ),
      completedSetCount: latestHistory.sets.length
    };
  }, [latestHistory, trackingType, weightUnit]);

  return {
    trackingType,
    isHistoryLoading,
    historyPreview,
    latestHistorySets: latestHistory?.sets ?? [],
    refreshHistory
  };
}
