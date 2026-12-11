import { Icon } from '@/src/components/ui/icon';
import { ExerciseRow } from '@/src/features/exercises/components/exercise-row';
import { getExerciseRowSubtitle } from '@/src/features/exercises/exercise-display.utils';
import type { ExerciseListItem } from '@/src/features/exercises/exercise.repository';
import { cn } from '@/src/lib/utils/cn.utils';
import { CheckIcon, PlusIcon } from 'lucide-react-native';
import { memo } from 'react';
import { View } from 'react-native';

interface ExercisePickerRowProps {
  exercise: ExerciseListItem;
  isSelected?: boolean;
  onPress: (exercise: ExerciseListItem) => void;
}

export const ExercisePickerRow = memo(function ExercisePickerRow({
  exercise,
  isSelected = false,
  onPress
}: ExercisePickerRowProps) {
  return (
    <ExerciseRow
      exercise={exercise}
      subtitle={getExerciseRowSubtitle(exercise)}
      onPress={onPress}
      accessibilityState={{ selected: isSelected }}
      rightAccessory={
        <View
          className={cn(
            'border-border bg-card h-12 w-12 items-center justify-center rounded-full border',
            isSelected && 'border-primary-subtle-border bg-primary-subtle'
          )}
        >
          <Icon
            as={isSelected ? CheckIcon : PlusIcon}
            size="sm"
            tone={isSelected ? 'primary' : 'secondaryForeground'}
          />
        </View>
      }
    />
  );
});
