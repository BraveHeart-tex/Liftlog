import { Icon } from '@/src/components/ui/icon';
import { PressableSurface } from '@/src/components/ui/pressable-surface';
import { Text } from '@/src/components/ui/text';
import type { Workout } from '@/src/db/schema';
import { useTodayWorkoutBlock } from '@/src/features/workouts/today/hooks/use-today-workout-block';
import { formatDuration } from '@/src/lib/utils/date.utils';
import { pluralize } from '@/src/lib/utils/string.utils';
import { iconSizes } from '@/src/theme/sizes';
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  ChevronUpIcon
} from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

const COLLAPSED_EXERCISE_COUNT = 3;

interface TodayWorkoutBlockProps {
  workout: Workout;
  setCount: number;
  onPress: (workoutId: string) => void;
}

function formatStartTime(timestamp: number) {
  return new Intl.DateTimeFormat(undefined, {
    hour: '2-digit',
    minute: '2-digit'
  }).format(new Date(timestamp));
}

export function TodayWorkoutBlock({
  workout,
  setCount,
  onPress
}: TodayWorkoutBlockProps) {
  const { exercises } = useTodayWorkoutBlock(workout.id);
  const [isExpanded, setIsExpanded] = useState(false);
  const hiddenCount = Math.max(0, exercises.length - COLLAPSED_EXERCISE_COUNT);
  const visibleExercises = isExpanded
    ? exercises
    : exercises.slice(0, COLLAPSED_EXERCISE_COUNT);
  const meta = [
    formatStartTime(workout.startedAt),
    formatDuration({
      startedAt: workout.startedAt,
      completedAt: workout.completedAt
    }),
    pluralize(setCount, 'set')
  ].join(' · ');

  return (
    <View className="border-border bg-card overflow-hidden rounded-lg border">
      <PressableSurface
        className="px-4 py-3"
        accessibilityRole="button"
        accessibilityLabel={`Open ${workout.name}`}
        onPress={() => onPress(workout.id)}
      >
        <View className="flex-row items-center gap-3">
          <View className="min-w-0 flex-1">
            <Text variant="bodyMedium" numberOfLines={1}>
              {workout.name}
            </Text>
            <View className="mt-0.5 flex-row items-center gap-1">
              <Icon as={CheckIcon} tone="success" size={iconSizes.sm} />
              <Text variant="small" tone="muted">
                {meta}
              </Text>
            </View>
          </View>
          <Icon
            as={ChevronRightIcon}
            tone="mutedForeground"
            size={iconSizes.md}
          />
        </View>

        {visibleExercises.length > 0 ? (
          <View className="mt-3 gap-1.5">
            {visibleExercises.map(exercise => (
              <View
                key={exercise.id}
                className="flex-row items-baseline justify-between gap-3"
              >
                <Text variant="small" className="flex-1" numberOfLines={1}>
                  {exercise.name}
                </Text>
                {exercise.setSummary ? (
                  <Text variant="small" tone="muted" numberOfLines={1}>
                    {exercise.setSummary}
                  </Text>
                ) : null}
              </View>
            ))}
          </View>
        ) : null}
      </PressableSurface>

      {hiddenCount > 0 ? (
        <PressableSurface
          className="border-border min-h-12 flex-row items-center gap-1 border-t px-4 py-3"
          accessibilityRole="button"
          accessibilityState={{ expanded: isExpanded }}
          onPress={() => setIsExpanded(current => !current)}
        >
          <Text variant="small" tone="muted">
            {isExpanded ? 'Show less' : `Show ${hiddenCount} more`}
          </Text>
          <Icon
            as={isExpanded ? ChevronUpIcon : ChevronDownIcon}
            tone="mutedForeground"
            size={iconSizes.sm}
          />
        </PressableSurface>
      ) : null}
    </View>
  );
}
