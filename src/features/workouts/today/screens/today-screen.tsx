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
import { formatTimelineSectionDate } from '@/src/features/workouts/today/timeline.utils';
import { MOTION_SPRING } from '@/src/lib/animations/motion.constants';
import { useReducedMotion } from '@/src/lib/animations/use-reduced-motion.hook';
import { iconSizes } from '@/src/theme/sizes';
import { Stack } from 'expo-router';
import { PlusIcon } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import Animated, {
  FadeInDown,
  LinearTransition
} from 'react-native-reanimated';

// Workout finished: the finished workout enters the top of the timeline from
// 12 px above, its values shown at once; older entries reflow.
const finishedWorkoutEntering = FadeInDown.springify()
  .mass(MOTION_SPRING.smooth.mass)
  .stiffness(MOTION_SPRING.smooth.stiffness)
  .damping(MOTION_SPRING.smooth.damping)
  .withInitialValues({
    opacity: 0,
    transform: [{ translateY: -12 }]
  });
const timelineEntryLayout = LinearTransition.springify()
  .mass(MOTION_SPRING.smooth.mass)
  .stiffness(MOTION_SPRING.smooth.stiffness)
  .damping(MOTION_SPRING.smooth.damping);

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
  const reduceMotion = useReducedMotion();
  const activeWorkoutId = activeWorkout?.id ?? null;
  const [observedActiveWorkoutId, setObservedActiveWorkoutId] =
    useState(activeWorkoutId);
  const [finishedWorkoutId, setFinishedWorkoutId] = useState<string | null>(
    null
  );

  // The workout that was active a moment ago is the one that just finished; a
  // discarded workout never reaches the timeline, so it never enters.
  if (activeWorkoutId !== observedActiveWorkoutId) {
    setObservedActiveWorkoutId(activeWorkoutId);
    setFinishedWorkoutId(
      activeWorkoutId === null ? observedActiveWorkoutId : null
    );
  }

  // The timeline stays out of the way until the workout in progress is finished.
  if (activeWorkout) {
    return (
      <ActiveWorkoutContent
        activeWorkout={activeWorkout}
        renderHeaderMenu={workoutActions => (
          <TimelineHeaderMenu workoutActions={workoutActions} />
        )}
      />
    );
  }

  return (
    <Screen withPadding={false} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ headerShown: false }} />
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
                <Animated.View
                  key={workout.id}
                  entering={
                    !reduceMotion && workout.id === finishedWorkoutId
                      ? finishedWorkoutEntering
                      : undefined
                  }
                  layout={reduceMotion ? undefined : timelineEntryLayout}
                >
                  <TodayWorkoutBlock
                    workout={workout}
                    setCount={setCount}
                    onPress={openWorkout}
                  />
                </Animated.View>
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
