import { Icon } from '@/src/components/ui/icon';
import { ExerciseRow } from '@/src/features/exercises/components/exercise-row';
import { getExerciseRowSubtitle } from '@/src/features/exercises/exercise-display.utils';
import type { ExerciseListItem } from '@/src/features/exercises/exercise.repository';
import { ChevronRightIcon } from 'lucide-react-native';

interface ExerciseListRowProps {
  exercise: ExerciseListItem;
  onPress: (exercise: ExerciseListItem) => void;
}

export function ExerciseListRow({ exercise, onPress }: ExerciseListRowProps) {
  return (
    <ExerciseRow
      exercise={exercise}
      subtitle={getExerciseRowSubtitle(exercise)}
      onPress={onPress}
      rightAccessory={<Icon as={ChevronRightIcon} tone="mutedForeground" />}
    />
  );
}
