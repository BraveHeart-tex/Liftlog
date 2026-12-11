import { Icon } from '@/src/components/ui/icon';
import { PressableSurface } from '@/src/components/ui/pressable-surface';
import { Text } from '@/src/components/ui/text';
import type { TimelinePageView } from '@/src/features/workouts/today/hooks/use-timeline-pages';
import { formatWorkoutBlockMeta } from '@/src/features/workouts/today/timeline.utils';
import { iconSizes } from '@/src/theme/sizes';
import { ChevronRightIcon } from 'lucide-react-native';
import { memo } from 'react';
import { View } from 'react-native';

const VISIBLE_EXERCISE_COUNT = 3;

interface TimelinePageBlockProps {
  page: TimelinePageView;
  onPress: (workoutId: string) => void;
}

/** An earlier page: one touch target that opens the workout's detail. */
export const TimelinePageBlock = memo(function TimelinePageBlock({
  page: { workout, setCount, exercises },
  onPress
}: TimelinePageBlockProps) {
  const visibleExercises = exercises.slice(0, VISIBLE_EXERCISE_COUNT);
  const hiddenCount = exercises.length - visibleExercises.length;

  return (
    <PressableSurface
      className="border-border bg-card rounded-lg border px-4 py-3"
      accessibilityRole="button"
      accessibilityLabel={`Open ${workout.name}`}
      onPress={() => onPress(workout.id)}
    >
      <View className="flex-row items-center gap-3">
        <View className="min-w-0 flex-1">
          <Text variant="bodyMedium" numberOfLines={1}>
            {workout.name}
          </Text>
          <Text variant="small" tone="muted" className="mt-0.5">
            {formatWorkoutBlockMeta(workout, setCount)}
          </Text>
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
          {hiddenCount > 0 ? (
            <Text variant="small" tone="muted">
              +{hiddenCount} more
            </Text>
          ) : null}
        </View>
      ) : null}
    </PressableSurface>
  );
});
