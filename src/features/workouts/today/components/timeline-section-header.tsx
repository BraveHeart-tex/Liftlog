import { Text } from '@/src/components/ui/text';
import type { Workout } from '@/src/db/schema';
import {
  formatTimelineDayLabel,
  formatTimelineSectionDate
} from '@/src/features/workouts/today/timeline.utils';
import { View } from 'react-native';

interface TimelineSectionHeaderProps {
  dateKey: Workout['dateKey'];
  todayDateKey: Workout['dateKey'];
  workoutCount: number;
}

export function TimelineSectionHeader({
  dateKey,
  todayDateKey,
  workoutCount
}: TimelineSectionHeaderProps) {
  return (
    <View
      className="bg-background flex-row items-baseline justify-between px-4 pt-4 pb-2"
      accessibilityRole="header"
    >
      <Text variant="bodyMedium">
        {formatTimelineSectionDate(dateKey, todayDateKey)}
      </Text>
      <Text variant="small" tone="muted">
        {formatTimelineDayLabel(dateKey, todayDateKey, workoutCount)}
      </Text>
    </View>
  );
}
