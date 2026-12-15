import { Text } from '@/src/components/ui/text';
import type { Workout } from '@/src/db';
import { formatActiveWorkoutTime } from '@/src/features/workouts/today/timeline.utils';
import { pluralize } from '@/src/lib/utils/string.utils';
import { useEffect, useState } from 'react';

interface ActiveWorkoutHeaderDurationProps {
  startedAt: Workout['startedAt'];
  exerciseCount?: number;
  completedSetCount?: number;
}

export function ActiveWorkoutHeaderDuration({
  startedAt,
  exerciseCount,
  completedSetCount
}: ActiveWorkoutHeaderDurationProps) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    setNow(Date.now());

    const intervalId = setInterval(() => {
      setNow(Date.now());
    }, 30000);

    return () => {
      clearInterval(intervalId);
    };
  }, [startedAt]);

  const details = [formatActiveWorkoutTime(startedAt, now)];

  if (exerciseCount !== undefined && completedSetCount !== undefined) {
    details.push(
      pluralize(exerciseCount, 'exercise'),
      pluralize(completedSetCount, 'set')
    );
  }

  return (
    <Text variant="small" tone="muted" numberOfLines={1} testID="today-screen">
      {details.join(' · ')}
    </Text>
  );
}
