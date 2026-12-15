import type { IconComponent } from '@/src/components/ui/icon';
import { RenameSheet } from '@/src/components/ui/rename-sheet';
import { Text } from '@/src/components/ui/text';
import type { Workout, WorkoutExercise } from '@/src/db';
import { ActiveWorkoutHeaderDuration } from '@/src/features/workouts/active/components/active-workout-header-duration';
import { RestTimerSheet } from '@/src/features/rest-timer/components/rest-timer-sheet';
import { RestTimerTrigger } from '@/src/features/rest-timer/components/rest-timer-trigger';
import { SaveWorkoutTemplateSheet } from '@/src/features/workouts/templates/components/save-workout-template-sheet';
import { useWorkoutRename } from '@/src/features/workouts/active/hooks/use-workout-rename';
import { Stack } from 'expo-router';
import { BookmarkIcon, PencilIcon, Trash2Icon } from 'lucide-react-native';
import { Fragment, useCallback, useState, type ReactNode } from 'react';
import { View } from 'react-native';

export interface ActiveWorkoutMenuAction {
  label: string;
  icon: IconComponent;
  onPress: () => void;
  disabled?: boolean;
  destructive?: boolean;
}

interface ActiveWorkoutHeaderWithActionsProps {
  workoutName: string;
  workoutId: Workout['id'];
  startedAt: Workout['startedAt'];
  canSaveTemplate: boolean;
  exerciseCount: number;
  completedSetCount: number;
  workoutExerciseRows: Pick<
    WorkoutExercise,
    'exerciseId' | 'order' | 'supersetId'
  >[];
  onDiscard: () => void;
  /** Renders the native header's menu, which lists the workout actions. */
  renderHeaderMenu?: (
    workoutActions: readonly ActiveWorkoutMenuAction[]
  ) => ReactNode;
}

export const ActiveWorkoutHeaderWithActions = ({
  workoutName,
  workoutId,
  startedAt,
  canSaveTemplate,
  exerciseCount,
  completedSetCount,
  workoutExerciseRows,
  onDiscard,
  renderHeaderMenu
}: ActiveWorkoutHeaderWithActionsProps) => {
  const [isRestTimerOpen, setIsRestTimerOpen] = useState(false);
  const [isRenameSheetOpen, setIsRenameSheetOpen] = useState(false);
  const [isTemplateSheetOpen, setIsTemplateSheetOpen] = useState(false);
  const hasWorkoutExercises = exerciseCount > 0;

  const renameWorkout = useWorkoutRename();

  const openRestTimer = useCallback(() => setIsRestTimerOpen(true), []);
  const closeRestTimer = useCallback(() => setIsRestTimerOpen(false), []);
  const openRenameSheet = useCallback(() => setIsRenameSheetOpen(true), []);
  const closeRenameSheet = useCallback(() => setIsRenameSheetOpen(false), []);
  const closeTemplateSheet = useCallback(
    () => setIsTemplateSheetOpen(false),
    []
  );

  const openTemplateDialog = useCallback(() => {
    if (!canSaveTemplate || isTemplateSheetOpen) {
      return;
    }

    setIsTemplateSheetOpen(true);
  }, [canSaveTemplate, isTemplateSheetOpen]);

  const handleRenameWorkout = useCallback(
    (nextName: string) => {
      try {
        const updatedWorkout = renameWorkout({
          workoutId,
          nextName
        });

        if (!updatedWorkout) {
          return 'Could not rename workout. Try again.';
        }
      } catch (error) {
        console.error('Failed to rename workout', error);

        return 'Could not rename workout. Try again.';
      }

      return undefined;
    },
    [renameWorkout, workoutId]
  );

  const workoutActions: readonly ActiveWorkoutMenuAction[] = [
    { label: 'Rename workout', icon: PencilIcon, onPress: openRenameSheet },
    {
      label: 'Save as template',
      icon: BookmarkIcon,
      onPress: openTemplateDialog,
      disabled: !canSaveTemplate
    },
    {
      label: 'Discard workout',
      icon: Trash2Icon,
      onPress: onDiscard,
      destructive: true
    }
  ];

  return (
    <Fragment>
      <Stack.Screen
        options={{
          headerShown: true,
          title: 'Active workout',
          headerRight: () => renderHeaderMenu?.(workoutActions)
        }}
      />

      <View className="flex-row items-center gap-2 px-4 pt-4 pb-1">
        <View className="min-w-0 flex-1 gap-1">
          <Text variant="h2" numberOfLines={1}>
            {workoutName}
          </Text>
          <ActiveWorkoutHeaderDuration
            startedAt={startedAt}
            exerciseCount={hasWorkoutExercises ? exerciseCount : undefined}
            completedSetCount={
              hasWorkoutExercises ? completedSetCount : undefined
            }
          />
        </View>
        <RestTimerTrigger onPress={openRestTimer} />
      </View>

      {isRestTimerOpen ? (
        <RestTimerSheet
          isOpen
          context={{ workoutId }}
          onClose={closeRestTimer}
        />
      ) : null}

      {isRenameSheetOpen ? (
        <RenameSheet
          isOpen
          title="Rename workout"
          description="Update the name shown while this workout is in progress."
          inputLabel="Workout name"
          initialName={workoutName}
          requiredMessage="Workout name is required."
          fallbackErrorMessage="Could not rename workout. Try again."
          onClose={closeRenameSheet}
          onSubmit={handleRenameWorkout}
        />
      ) : null}

      {isTemplateSheetOpen ? (
        <SaveWorkoutTemplateSheet
          isOpen
          initialName={workoutName}
          workoutExerciseRows={workoutExerciseRows}
          onClose={closeTemplateSheet}
        />
      ) : null}
    </Fragment>
  );
};
