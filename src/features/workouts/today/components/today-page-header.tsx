import { Text } from '@/src/components/ui/text';
import { View } from 'react-native';

interface TodayPageHeaderProps {
  todayAt: number;
  sectionLabel: string;
}

function formatSectionDate(timestamp: number) {
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short'
  }).format(new Date(timestamp));
}

export function TodayPageHeader({
  todayAt,
  sectionLabel
}: TodayPageHeaderProps) {
  return (
    <View>
      <Text variant="h1" testID="today-screen">
        Today
      </Text>

      <View className="mt-6 mb-2 flex-row items-baseline justify-between">
        <Text variant="bodyMedium">{formatSectionDate(todayAt)}</Text>
        <Text variant="small" tone="muted">
          {sectionLabel}
        </Text>
      </View>
    </View>
  );
}
