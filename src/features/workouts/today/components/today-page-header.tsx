import { Text } from '@/src/components/ui/text';
import { View } from 'react-native';

interface TodayPageHeaderProps {
  dateLabel: string;
  sectionLabel: string;
}

export function TodayPageHeader({
  dateLabel,
  sectionLabel
}: TodayPageHeaderProps) {
  return (
    <View>
      <View className="min-h-12 flex-row items-center justify-between">
        <Text variant="h1" testID="today-screen">
          Today
        </Text>
      </View>

      <View className="mt-4 mb-2 flex-row items-baseline justify-between">
        <Text variant="bodyMedium">{dateLabel}</Text>
        <Text variant="small" tone="muted">
          {sectionLabel}
        </Text>
      </View>
    </View>
  );
}
