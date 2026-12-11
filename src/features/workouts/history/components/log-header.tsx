import { Text } from '@/src/components/ui/text';
import { View } from 'react-native';

export function LogHeader() {
  return (
    <View className="min-h-11 flex-row items-center">
      <Text variant="h1">Log</Text>
    </View>
  );
}
