import { BackButton } from '@/src/components/ui/back-button';
import { LoadingState } from '@/src/components/ui/loading-state';
import { Screen } from '@/src/components/ui/screen';
import { Text } from '@/src/components/ui/text';
import { ExerciseTrackSection } from '@/src/features/workouts/set-entry/components/exercise-track-section';
import { useActiveWorkoutExerciseDetail } from '@/src/features/workouts/active/hooks/use-active-workout-exercise-detail';
import { HISTORICAL_WORKOUT_EDIT_DRAFT_STATUS } from '@/src/features/workouts/history/history.repository';
import { KeyboardAvoidingView, Platform, View } from 'react-native';

export function HistoricalWorkoutEditExerciseScreen({
  workoutExerciseId
}: {
  workoutExerciseId?: string;
}) {
  const { item, workout, isLoading } =
    useActiveWorkoutExerciseDetail(workoutExerciseId);

  const keyboardAvoidingBehavior =
    Platform.OS === 'ios' ? ('padding' as const) : ('height' as const);

  if (workoutExerciseId && isLoading) {
    return (
      <Screen withPadding={false}>
        <LoadingState label="Loading exercise..." />
      </Screen>
    );
  }

  if (!item || workout?.status !== HISTORICAL_WORKOUT_EDIT_DRAFT_STATUS) {
    return (
      <Screen
        withPadding={false}
        contentClassName="items-center justify-center px-6"
      >
        <Text variant="h3" className="text-center">
          Exercise not found
        </Text>
        <BackButton variant="text" className="mt-4" />
      </Screen>
    );
  }

  return (
    <Screen withPadding={false} edges={[]}>
      <View className="flex-1 px-4">
        <View className="pt-6 pb-4">
          <Text variant="h2">{item.exercise?.name ?? 'Unknown exercise'}</Text>
        </View>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={keyboardAvoidingBehavior}
          className="w-full flex-1"
        >
          <ExerciseTrackSection
            item={item}
            mode="historical"
            historyBeforeStartedAt={workout.startedAt}
            historyTemplateId={workout.templateId}
            preserveExistingSetCompletedAt
          />
        </KeyboardAvoidingView>
      </View>
    </Screen>
  );
}
