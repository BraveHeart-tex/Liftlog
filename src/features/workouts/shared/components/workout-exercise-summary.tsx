import { Text } from '@/src/components/ui/text';
import type { Set } from '@/src/db';
import {
  formatTrackingValue,
  getSetValues,
  type TrackingType
} from '@/src/features/progress/tracking.domain';
import { cn } from '@/src/lib/utils/cn.utils';
import {
  formatWeightForUnit,
  type WeightUnit
} from '@/src/lib/utils/weight.utils';
import { View } from 'react-native';
import { WorkoutSetSummary } from '@/src/features/workouts/shared/components/workout-set-summary';
import {
  getDisplaySetGroups,
  getWeightRepsVolume
} from '@/src/features/workouts/shared/set-display.utils';

interface WorkoutExerciseSummaryProps {
  exerciseName: string;
  completedSets: Set[];
  weightUnit: WeightUnit;
  trackingType?: TrackingType;
  personalRecordSetIds?: ReadonlySet<string>;
  emptyText?: string;
  className?: string;
}

export function WorkoutExerciseSummary({
  exerciseName,
  completedSets,
  weightUnit,
  trackingType = 'weight_reps',
  personalRecordSetIds,
  emptyText,
  className
}: WorkoutExerciseSummaryProps) {
  const exerciseVolume = getWeightRepsVolume(completedSets);
  const shouldShowVolume = trackingType === 'weight_reps';
  const latestSet = completedSets.at(-1);
  const setCountLabel = `${completedSets.length} ${
    completedSets.length === 1 ? 'set' : 'sets'
  }`;
  const displayGroups = getDisplaySetGroups(
    completedSets,
    {
      personalRecordSetIds
    },
    trackingType
  );
  const shouldShowSetDetails = displayGroups.length > 1;

  return (
    <View className={cn('gap-3', className)}>
      <View className="flex-row items-start justify-between gap-3">
        <View className="flex-1">
          <Text variant="bodyMedium" numberOfLines={2}>
            {exerciseName}
          </Text>
          {completedSets.length > 0 ? (
            <Text variant="small" tone="muted" className="mt-0.5">
              {setCountLabel}
            </Text>
          ) : null}
        </View>

        {latestSet ? (
          <Text
            variant="small"
            weight="medium"
            className="text-foreground mt-6"
          >
            {formatTrackingValue(
              trackingType,
              getSetValues(latestSet),
              weightUnit
            )}
          </Text>
        ) : null}
      </View>

      {completedSets.length > 0 ? (
        shouldShowVolume ? (
          <Text variant="small" tone="muted">
            {formatWeightForUnit(exerciseVolume, weightUnit, {
              useGrouping: true,
              maximumFractionDigits: 0
            })}{' '}
            {weightUnit} total
          </Text>
        ) : null
      ) : emptyText ? (
        <Text variant="small" tone="muted" numberOfLines={1}>
          {emptyText}
        </Text>
      ) : null}

      {shouldShowSetDetails ? (
        <WorkoutSetSummary
          completedSets={completedSets}
          weightUnit={weightUnit}
          trackingType={trackingType}
          personalRecordSetIds={personalRecordSetIds}
          displayGroups={displayGroups}
        />
      ) : null}
    </View>
  );
}
