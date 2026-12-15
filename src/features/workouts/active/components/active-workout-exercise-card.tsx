import type { Set } from '@/src/db/schema';
import { Icon } from '@/src/components/ui/icon';
import { PressableSurface } from '@/src/components/ui/pressable-surface';
import { resolveTrackingType } from '@/src/features/progress/tracking.domain';
import type { WorkoutExerciseWithSets } from '@/src/features/workouts/shared/workout-components.types';
import { WorkoutExerciseSummary } from '@/src/features/workouts/shared/components/workout-exercise-summary';
import { formatCompletedSets } from '@/src/features/workouts/shared/set-display.utils';
import { cn } from '@/src/lib/utils/cn.utils';
import type { WeightUnit } from '@/src/lib/utils/weight.utils';
import { iconSizes } from '@/src/theme/sizes';
import { router } from 'expo-router';
import { ChevronRightIcon } from 'lucide-react-native';
import { View } from 'react-native';

interface ActiveWorkoutExerciseCardProps {
  item: WorkoutExerciseWithSets;
  /** Shown until this workout has its first completed set. */
  previousSets?: Set[];
  className?: string;
  mode?: 'active' | 'historical' | 'historical-edit';
  variant?: 'default' | 'grouped';
  weightUnit: WeightUnit;
  onLongPress?: () => void;
  pressable?: boolean;
}

export function navigateToWorkoutExercise(
  item: WorkoutExerciseWithSets,
  mode: 'active' | 'historical' | 'historical-edit' = 'active'
) {
  const pathname =
    mode === 'historical'
      ? '/workouts/backfill/exercise/[workoutExerciseId]'
      : mode === 'historical-edit'
        ? '/workouts/edit/exercise/[workoutExerciseId]'
        : '/workout/exercise/[workoutExerciseId]';

  router.navigate({
    pathname,
    params: { workoutExerciseId: item.workoutExercise.id }
  });
}

export function ActiveWorkoutExerciseCard({
  item,
  previousSets = [],
  className,
  mode = 'active',
  variant = 'default',
  weightUnit,
  onLongPress,
  pressable = true
}: ActiveWorkoutExerciseCardProps) {
  const isGrouped = variant === 'grouped';
  const completedSets = item.sets.filter(set => set.status === 'completed');
  const exerciseName = item.exercise?.name ?? 'Unknown exercise';
  const trackingType = resolveTrackingType(item.exercise?.trackingType);
  const previousSetSummary = formatCompletedSets(
    previousSets,
    weightUnit,
    trackingType
  );
  const emptyText = previousSetSummary
    ? `Last: ${previousSetSummary}`
    : 'Tap to log sets';
  const content = isGrouped ? (
    <View className="flex-row items-center gap-3 py-3">
      <WorkoutExerciseSummary
        exerciseName={exerciseName}
        completedSets={completedSets}
        weightUnit={weightUnit}
        trackingType={trackingType}
        emptyText={emptyText}
        className="min-w-0 flex-1"
      />
      <Icon as={ChevronRightIcon} size={iconSizes.md} tone="mutedForeground" />
    </View>
  ) : (
    <View className="bg-card flex-row items-center gap-3 p-4">
      <WorkoutExerciseSummary
        exerciseName={exerciseName}
        completedSets={completedSets}
        weightUnit={weightUnit}
        trackingType={trackingType}
        emptyText={emptyText}
        className="min-w-0 flex-1"
      />
      <Icon as={ChevronRightIcon} size={iconSizes.md} tone="mutedForeground" />
    </View>
  );

  const containerClassName = cn(
    isGrouped
      ? 'bg-transparent'
      : 'border-border bg-card overflow-hidden rounded-lg border',
    className
  );

  if (!pressable) {
    return <View className={containerClassName}>{content}</View>;
  }

  return (
    <PressableSurface
      containerClassName={containerClassName}
      className={
        isGrouped
          ? 'active:bg-secondary active:opacity-100'
          : 'active:opacity-80'
      }
      pressedScale={isGrouped ? 1 : undefined}
      accessibilityLabel={exerciseName}
      onPress={() => navigateToWorkoutExercise(item, mode)}
      onLongPress={onLongPress}
    >
      {content}
    </PressableSurface>
  );
}
