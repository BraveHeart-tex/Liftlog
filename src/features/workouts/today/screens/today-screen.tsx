import { Icon } from '@/src/components/ui/icon';
import { PressableSurface } from '@/src/components/ui/pressable-surface';
import { Screen } from '@/src/components/ui/screen';
import { Text } from '@/src/components/ui/text';
import { ActiveWorkoutContent } from '@/src/features/workouts/active/components/active-workout-content';
import { TimelineHeaderMenu } from '@/src/features/workouts/today/components/timeline-header-menu';
import { TodayPageHeader } from '@/src/features/workouts/today/components/today-page-header';
import { TodayStartRows } from '@/src/features/workouts/today/components/today-start-rows';
import { TodayTimeline } from '@/src/features/workouts/today/components/today-timeline';
import { TodayWorkoutBlock } from '@/src/features/workouts/today/components/today-workout-block';
import { useTodayPage } from '@/src/features/workouts/today/hooks/use-today-page';
import {
  formatActiveWorkoutDate,
  formatTimelineSectionDate
} from '@/src/features/workouts/today/timeline.utils';
import { iconSizes } from '@/src/theme/sizes';
import { PlusIcon } from 'lucide-react-native';
import { View } from 'react-native';

export function TodayScreen() {
  const {
    todayDateKey,
    activeWorkout,
    finishedWorkouts,
    templates,
    pendingStart,
    showStartRows,
    showStartAnother,
    openStartAnother,
    handleStartEmpty,
    handleStartTemplate,
    openTemplates,
    openWorkout
  } = useTodayPage();

  // The timeline stays out of the way until the workout in progress is finished.
  if (activeWorkout) {
    return (
      <ActiveWorkoutContent
        activeWorkout={activeWorkout}
        renderPageHeader={workoutActions => (
          <TodayPageHeader
            dateLabel={formatActiveWorkoutDate(
              activeWorkout.dateKey,
              todayDateKey
            )}
            sectionLabel="In progress"
            action={<TimelineHeaderMenu workoutActions={workoutActions} />}
          />
        )}
      />
    );
  }

  return (
    <Screen withPadding={false} keyboardShouldPersistTaps="handled">
      <TodayTimeline
        todayDateKey={todayDateKey}
        onOpenWorkout={openWorkout}
        todayContent={
          <View className="px-4 pb-6">
            <TodayPageHeader
              dateLabel={formatTimelineSectionDate(todayDateKey, todayDateKey)}
              sectionLabel={
                finishedWorkouts.length > 0 ? 'Finished' : 'Start a workout'
              }
            />

            <View className="gap-2">
              {finishedWorkouts.map(({ workout, setCount }) => (
                <TodayWorkoutBlock
                  key={workout.id}
                  workout={workout}
                  setCount={setCount}
                  onPress={openWorkout}
                />
              ))}

              {showStartAnother ? (
                <PressableSurface
                  className="border-border bg-card min-h-14 flex-row items-center gap-3 rounded-lg border px-4 py-3"
                  accessibilityRole="button"
                  accessibilityLabel="Start another workout"
                  onPress={openStartAnother}
                >
                  <Icon as={PlusIcon} tone="primary" size={iconSizes.md} />
                  <Text variant="bodyMedium" tone="primary">
                    Start another workout
                  </Text>
                </PressableSurface>
              ) : null}

              {showStartRows ? (
                <TodayStartRows
                  templates={templates}
                  pendingStart={pendingStart}
                  onStartEmpty={handleStartEmpty}
                  onStartTemplate={handleStartTemplate}
                  onOpenTemplates={openTemplates}
                />
              ) : null}
            </View>
          </View>
        }
      />
    </Screen>
  );
}
