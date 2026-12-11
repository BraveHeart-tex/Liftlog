import { Icon } from '@/src/components/ui/icon';
import { PressableSurface } from '@/src/components/ui/pressable-surface';
import { PulsatingDot } from '@/src/components/ui/pulsating-dot';
import { Screen } from '@/src/components/ui/screen';
import { Text } from '@/src/components/ui/text';
import { TodayStartRows } from '@/src/features/workouts/today/components/today-start-rows';
import { TodayWorkoutBlock } from '@/src/features/workouts/today/components/today-workout-block';
import { useTodayPage } from '@/src/features/workouts/today/hooks/use-today-page';
import { pluralize } from '@/src/lib/utils/string.utils';
import { iconSizes } from '@/src/theme/sizes';
import { ChevronRightIcon, PlusIcon } from 'lucide-react-native';
import { View } from 'react-native';

function formatSectionDate(timestamp: number) {
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short'
  }).format(new Date(timestamp));
}

export function TodayScreen() {
  const {
    todayAt,
    activeWorkout,
    finishedWorkouts,
    templates,
    pendingStart,
    showStartRows,
    showStartAnother,
    openStartAnother,
    handleStartEmpty,
    handleStartTemplate,
    resumeWorkout,
    openTemplates,
    openWorkout
  } = useTodayPage();

  const sectionLabel = activeWorkout
    ? 'In progress'
    : finishedWorkouts.length > 0
      ? 'Finished'
      : 'Start a workout';

  return (
    <Screen scroll keyboardShouldPersistTaps="handled">
      <Text variant="h1" testID="today-screen">
        Today
      </Text>

      <View className="mt-6 mb-2 flex-row items-baseline justify-between">
        <Text variant="bodyMedium">{formatSectionDate(todayAt)}</Text>
        <Text variant="small" tone="muted">
          {sectionLabel}
        </Text>
      </View>

      <View className="gap-2">
        {finishedWorkouts.map(({ workout, setCount }) => (
          <TodayWorkoutBlock
            key={workout.id}
            workout={workout}
            setCount={setCount}
            onPress={openWorkout}
          />
        ))}

        {activeWorkout ? (
          <PressableSurface
            className="border-border bg-card min-h-16 flex-row items-center gap-3 rounded-lg border px-4 py-3"
            accessibilityRole="button"
            accessibilityLabel={`Open ${activeWorkout.name}`}
            onPress={resumeWorkout}
          >
            <PulsatingDot />
            <View className="min-w-0 flex-1">
              <Text variant="bodyMedium" numberOfLines={1}>
                {activeWorkout.name}
              </Text>
              <Text variant="small" tone="muted" className="mt-0.5">
                {`${pluralize(activeWorkout.exerciseCount, 'exercise')} · ${pluralize(
                  activeWorkout.completedSetCount,
                  'set'
                )}`}
              </Text>
            </View>
            <Icon
              as={ChevronRightIcon}
              tone="mutedForeground"
              size={iconSizes.md}
            />
          </PressableSurface>
        ) : null}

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
    </Screen>
  );
}
