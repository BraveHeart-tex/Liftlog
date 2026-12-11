import { Icon } from '@/src/components/ui/icon';
import { Skeleton } from '@/src/components/ui/skeleton';
import { Text } from '@/src/components/ui/text';
import type { WorkoutExerciseWithSets } from '@/src/features/workouts/shared/workout-components.types';
import { useExerciseTrackTab } from '@/src/features/workouts/set-entry/hooks/use-exercise-track-tab';
import { iconSizes } from '@/src/theme/sizes';
import { Link } from 'expo-router';
import { ChevronRightIcon, HistoryIcon } from 'lucide-react-native';
import { createContext, useContext, type ReactNode } from 'react';
import { View } from 'react-native';

interface LastWorkoutSummaryProps {
  workoutExerciseId: string;
}

interface ExerciseTrackProviderProps {
  item: WorkoutExerciseWithSets;
  historyBeforeStartedAt?: number;
  historyTemplateId?: string | null;
  children: ReactNode;
}

type ExerciseTrackContextValue = ReturnType<typeof useExerciseTrackTab>;

const ExerciseTrackContext = createContext<
  ExerciseTrackContextValue | undefined
>(undefined);

export function useExerciseTrackContext() {
  const context = useContext(ExerciseTrackContext);

  if (!context) {
    throw new Error(
      'useExerciseTrackContext must be used within ExerciseTrackProvider'
    );
  }

  return context;
}

function LastWorkoutSummarySkeleton() {
  return (
    <View
      accessible
      accessibilityLabel="Loading last workout"
      accessibilityRole="progressbar"
      accessibilityState={{ busy: true }}
      className="border-border bg-card mb-5 rounded-lg border p-3"
    >
      <View className="flex-row items-center gap-3">
        <Skeleton className="h-8 w-8 rounded-lg" />

        <View className="min-w-0 flex-1 gap-1">
          <Skeleton className="h-4 w-32 rounded-sm" />
        </View>

        <Skeleton className="h-4 w-16 rounded-sm" />
      </View>
    </View>
  );
}

function LastWorkoutSummary({ workoutExerciseId }: LastWorkoutSummaryProps) {
  const { historyPreview } = useExerciseTrackContext();

  if (!historyPreview) {
    return null;
  }

  return (
    <View className="border-border bg-card mb-5 rounded-lg border p-3">
      <View className="flex-row items-center gap-3">
        <View className="bg-primary/10 h-8 w-8 items-center justify-center rounded-lg">
          <Icon as={HistoryIcon} tone="primary" size="sm" />
        </View>

        <View className="min-w-0 flex-1">
          <Text variant="small" numberOfLines={1} weight="medium">
            {historyPreview.completedSetSummary}
          </Text>
        </View>

        <Link
          href={{
            pathname: '/(tabs)/workout/exercise/[workoutExerciseId]/history',
            params: { workoutExerciseId }
          }}
          dangerouslySingular
        >
          <View className="flex-row items-center gap-1">
            <Text tone="primary" variant="small" weight="medium">
              History
            </Text>
            <Icon as={ChevronRightIcon} tone="primary" size={iconSizes.sm} />
          </View>
        </Link>
      </View>
    </View>
  );
}

export function ExerciseTrackProvider({
  item,
  historyBeforeStartedAt,
  historyTemplateId,
  children
}: ExerciseTrackProviderProps) {
  const exerciseTrackState = useExerciseTrackTab(
    item,
    historyBeforeStartedAt,
    historyTemplateId
  );

  return (
    <ExerciseTrackContext.Provider value={exerciseTrackState}>
      <View className="w-full flex-1">
        {exerciseTrackState.isHistoryLoading ? (
          <LastWorkoutSummarySkeleton />
        ) : (
          <LastWorkoutSummary workoutExerciseId={item.workoutExercise.id} />
        )}
        {children}
      </View>
    </ExerciseTrackContext.Provider>
  );
}
