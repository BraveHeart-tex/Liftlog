import { Icon } from '@/src/components/ui/icon';
import { PressableSurface } from '@/src/components/ui/pressable-surface';
import { Text } from '@/src/components/ui/text';
import type { WorkoutStartTemplateItem } from '@/src/features/workouts/templates/hooks/use-workout-templates';
import { cn } from '@/src/lib/utils/cn.utils';
import { iconSizes } from '@/src/theme/sizes';
import {
  ChevronRightIcon,
  LayersIcon,
  PlayIcon,
  PlusIcon
} from 'lucide-react-native';
import { View } from 'react-native';

interface TodayStartRowsProps {
  templates: WorkoutStartTemplateItem[];
  pendingStart: string | null;
  onStartEmpty: () => void;
  onStartTemplate: (templateId: string) => void;
  onOpenTemplates: () => void;
}

const rowClassName = 'border-border min-h-14 flex-row items-center px-4 py-3';

export function TodayStartRows({
  templates,
  pendingStart,
  onStartEmpty,
  onStartTemplate,
  onOpenTemplates
}: TodayStartRowsProps) {
  const isStarting = pendingStart !== null;

  return (
    <View className="border-border bg-card overflow-hidden rounded-lg border">
      {templates.map((item, index) => (
        <PressableSurface
          key={item.template.id}
          className={cn(rowClassName, { 'border-t': index > 0 })}
          accessibilityRole="button"
          accessibilityLabel={`Start ${item.template.name} workout`}
          accessibilityState={{ busy: pendingStart === item.template.id }}
          disabled={isStarting}
          onPress={() => onStartTemplate(item.template.id)}
        >
          <View className="min-w-0 flex-1">
            <Text variant="bodyMedium" numberOfLines={1}>
              {item.template.name}
            </Text>
            <Text
              variant="small"
              tone="muted"
              className="mt-0.5"
              numberOfLines={1}
            >
              {pendingStart === item.template.id
                ? 'Starting workout...'
                : item.exerciseSummary}
            </Text>
          </View>
          <Icon
            as={PlayIcon}
            tone="primary"
            size={iconSizes.md}
            className="ml-4 shrink-0"
          />
        </PressableSurface>
      ))}

      <PressableSurface
        className={cn(rowClassName, 'gap-3', {
          'border-t': templates.length > 0
        })}
        accessibilityRole="button"
        accessibilityLabel="Start empty workout"
        accessibilityState={{ busy: pendingStart === 'empty' }}
        disabled={isStarting}
        onPress={onStartEmpty}
      >
        <Icon as={PlusIcon} tone="primary" size={iconSizes.md} />
        <Text variant="bodyMedium" tone="primary">
          {pendingStart === 'empty' ? 'Starting workout...' : 'Start empty'}
        </Text>
      </PressableSurface>

      <PressableSurface
        className={cn(rowClassName, 'gap-3 border-t')}
        accessibilityRole="button"
        accessibilityLabel="Templates"
        disabled={isStarting}
        onPress={onOpenTemplates}
      >
        <Icon as={LayersIcon} tone="mutedForeground" size={iconSizes.md} />
        <Text variant="bodyMedium" className="flex-1">
          Templates
        </Text>
        <Icon
          as={ChevronRightIcon}
          tone="mutedForeground"
          size={iconSizes.md}
        />
      </PressableSurface>
    </View>
  );
}
