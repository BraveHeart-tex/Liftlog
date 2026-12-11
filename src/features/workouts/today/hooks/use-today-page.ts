import { useDrizzle } from '@/src/providers/database-provider';
import { getCompletedWorkoutLogRowsForDateKeyQuery } from '@/src/features/workouts/history/history.repository';
import { useWorkoutStart } from '@/src/features/workouts/active/hooks/use-workout-start';
import { useWorkoutTemplates } from '@/src/features/workouts/templates/hooks/use-workout-templates';
import { useLiveWithFallback } from '@/src/lib/db/use-live-with-fallback.hook';
import { toLocalDateKey } from '@/src/lib/utils/date.utils';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';

type PendingStart = 'empty' | string | null;

export function useTodayPage() {
  const db = useDrizzle();
  const { activeWorkout, startWorkout, startWorkoutFromTemplate } =
    useWorkoutStart();
  const { templates } = useWorkoutTemplates();
  const [todayAt, setTodayAt] = useState(() => Date.now());
  const [pendingStart, setPendingStart] = useState<PendingStart>(null);
  const [isStartAnotherOpen, setIsStartAnotherOpen] = useState(false);
  const todayDateKey = toLocalDateKey(todayAt);

  useFocusEffect(
    useCallback(() => {
      setPendingStart(null);
      setIsStartAnotherOpen(false);
      setTodayAt(Date.now());
    }, [])
  );

  const finishedResult = useLiveWithFallback(
    getCompletedWorkoutLogRowsForDateKeyQuery(db, todayDateKey),
    [db, todayDateKey]
  );
  // Same-day workouts read oldest first; the query returns newest first.
  const finishedWorkouts = useMemo(
    () => [...finishedResult.data].reverse(),
    [finishedResult.data]
  );

  const handleStartEmpty = useCallback(() => {
    if (pendingStart !== null) {
      return;
    }

    setPendingStart('empty');

    if (startWorkout()) {
      setIsStartAnotherOpen(false);
    }

    setPendingStart(null);
  }, [pendingStart, startWorkout]);

  const handleStartTemplate = useCallback(
    (templateId: string) => {
      if (pendingStart !== null) {
        return;
      }

      setPendingStart(templateId);

      if (startWorkoutFromTemplate(templateId)) {
        setIsStartAnotherOpen(false);
      }

      setPendingStart(null);
    },
    [pendingStart, startWorkoutFromTemplate]
  );

  const openTemplates = useCallback(() => {
    router.navigate('/workouts/templates');
  }, []);

  const openWorkout = useCallback((workoutId: string) => {
    router.navigate({
      pathname: '/workouts/[id]',
      params: { id: workoutId }
    });
  }, []);

  return {
    todayAt,
    todayDateKey,
    activeWorkout,
    finishedWorkouts,
    templates,
    pendingStart,
    showStartRows:
      !activeWorkout && (finishedWorkouts.length === 0 || isStartAnotherOpen),
    showStartAnother:
      !activeWorkout && finishedWorkouts.length > 0 && !isStartAnotherOpen,
    openStartAnother: () => setIsStartAnotherOpen(true),
    handleStartEmpty,
    handleStartTemplate,
    openTemplates,
    openWorkout
  };
}
