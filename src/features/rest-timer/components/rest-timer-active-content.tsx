import { Button } from '@/src/components/ui/button';
import { Icon } from '@/src/components/ui/icon';
import { RestTimerCountdown } from '@/src/features/rest-timer/components/rest-timer-countdown';
import { REST_TIMER_INCREMENT_SECONDS } from '@/src/features/rest-timer/rest-timer.constants';
import { useRestTimerStore } from '@/src/features/rest-timer/rest-timer.store';
import { triggerHapticToggle } from '@/src/lib/haptics/haptics';
import { PauseIcon, PlayIcon, XIcon } from 'lucide-react-native';
import { View } from 'react-native';

interface RestTimerActiveContentProps {
  /** Set while the sheet holds a just-completed timer at 0:00. */
  completedActiveDuration?: number;
}

export function RestTimerActiveContent({
  completedActiveDuration
}: RestTimerActiveContentProps) {
  const status = useRestTimerStore(state => state.status);
  const secondsRemaining = useRestTimerStore(state => state.secondsRemaining);
  const activeDuration = useRestTimerStore(
    state => state.activeDurationSeconds
  );
  const endTime = useRestTimerStore(state => state.endTime);
  const pausedRemainingMs = useRestTimerStore(state => state.pausedRemainingMs);
  const addTime = useRestTimerStore(state => state.addTime);
  const pauseTimer = useRestTimerStore(state => state.pause);
  const resumeTimer = useRestTimerStore(state => state.resume);
  const cancelTimer = useRestTimerStore(state => state.cancel);
  const isCompleted = completedActiveDuration !== undefined;
  const isPaused = !isCompleted && status === 'paused';
  const canResume = secondsRemaining > 0;

  const handlePause = () => {
    triggerHapticToggle(false, 'rest timer pause');
    pauseTimer();
  };

  const handleResume = () => {
    triggerHapticToggle(true, 'rest timer resume');
    resumeTimer();
  };

  const handleAddTime = () => {
    addTime(REST_TIMER_INCREMENT_SECONDS);
  };

  const handleCancel = () => {
    triggerHapticToggle(false, 'rest timer cancel');
    cancelTimer();
  };

  return (
    <View
      className="flex-1 items-center justify-end gap-4"
      pointerEvents={isCompleted ? 'none' : 'auto'}
    >
      <RestTimerCountdown
        status={isPaused ? 'paused' : 'running'}
        secondsRemaining={isCompleted ? 0 : secondsRemaining}
        activeDuration={completedActiveDuration ?? activeDuration}
        endTime={isCompleted ? null : endTime}
        pausedRemainingMs={isCompleted ? null : pausedRemainingMs}
      />

      <View className="w-full gap-2">
        <View className="w-full flex-row items-center gap-2.5">
          <View className="flex-1">
            <Button
              variant="secondary"
              size="lg"
              fullWidth
              textStyle={{ fontVariant: ['tabular-nums'] }}
              accessibilityLabel="Add 30 seconds to rest timer"
              onPress={handleAddTime}
            >
              +30 sec
            </Button>
          </View>
          <View className="flex-1">
            {isPaused ? (
              <Button
                size="lg"
                fullWidth
                disabled={!canResume}
                onPress={handleResume}
                leftIcon={
                  <Icon as={PlayIcon} tone="primaryForeground" size="md" />
                }
              >
                Resume
              </Button>
            ) : (
              <Button
                size="lg"
                fullWidth
                onPress={handlePause}
                leftIcon={
                  <Icon as={PauseIcon} tone="primaryForeground" size="md" />
                }
              >
                Pause
              </Button>
            )}
          </View>
        </View>

        <Button
          variant="ghost"
          fullWidth
          textClassName="text-danger text-small"
          leftIcon={<Icon as={XIcon} tone="danger" size="sm" />}
          onPress={handleCancel}
        >
          End rest
        </Button>
      </View>
    </View>
  );
}
