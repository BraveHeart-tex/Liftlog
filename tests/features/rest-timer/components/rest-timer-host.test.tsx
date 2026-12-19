import type { createRestTimerCoordinator } from '@/src/features/rest-timer/rest-timer.coordinator';
import { act, render } from '@testing-library/react-native';

type CoordinatorDependencies = Parameters<typeof createRestTimerCoordinator>[0];

const calls: string[] = [];
let feedback: CoordinatorDependencies['feedback'] | undefined;

jest.doMock('@/src/features/rest-timer/rest-timer.coordinator', () => ({
  createRestTimerCoordinator: (dependencies: CoordinatorDependencies) => {
    feedback = dependencies.feedback;

    return {
      restore: () => Promise.resolve(),
      start: jest.fn(),
      stop: jest.fn(),
      setNotificationsEnabled: jest.fn(),
      reconcileNotificationAccess: jest.fn(),
      acknowledgeNotificationCompletion: jest.fn()
    };
  }
}));
jest.doMock('@/src/lib/haptics/haptics', () => ({
  triggerHapticAlarm: () => calls.push('haptic: alarm'),
  triggerHapticAlarmPulse: () => calls.push('haptic: impact')
}));
jest.doMock('@/src/features/settings/hooks/use-settings', () => ({
  useSettings: () => ({ restTimerNotificationsEnabled: false })
}));
jest.doMock(
  '@/src/features/rest-timer/hooks/use-rest-timer-workout-context-validator',
  () => ({ useRestTimerWorkoutContextValidator: () => undefined })
);
jest.doMock(
  '@/src/features/rest-timer/hooks/use-rest-timer-notification-responses',
  () => ({ useRestTimerNotificationResponses: () => undefined })
);
jest.doMock(
  '@/src/features/rest-timer/rest-timer-notifications.service',
  () => ({
    reconcileRestTimerNotificationChannel: () => Promise.resolve(),
    subscribeToRestTimerNotificationPermissionChanges: () => () => undefined
  })
);
jest.doMock(
  '@/src/features/rest-timer/rest-timer-runtime-snapshot.repository',
  () => ({ restTimerSnapshotStore: {} })
);
jest.doMock('@/src/components/ui/snackbar', () => ({
  showSnackbar: jest.fn(),
  dismissSnackbar: jest.fn()
}));
jest.doMock('expo-audio', () => ({
  useAudioPlayer: () => ({
    seekTo: () => Promise.resolve(),
    play: jest.fn(),
    pause: jest.fn()
  })
}));

const hostPromise =
  import('@/src/features/rest-timer/components/rest-timer-host');
const beatsPromise =
  import('@/src/features/rest-timer/rest-timer-completion-beats');

beforeEach(() => {
  jest.useFakeTimers();
  calls.length = 0;
});

afterEach(() => {
  jest.useRealTimers();
});

it('gives each completion haptic a visual beat at 0, 200 and 400 ms', async () => {
  const { RestTimerHost } = await hostPromise;
  const { subscribeToRestTimerCompletionBeats } = await beatsPromise;
  const unsubscribe = subscribeToRestTimerCompletionBeats(beat => {
    calls.push(`beat: ${beat}`);
  });

  render(<RestTimerHost />);
  await act(async () => {
    await Promise.resolve();
  });

  act(() => {
    void feedback?.complete({ showMessage: false });
  });

  expect(calls).toEqual(['haptic: alarm', 'beat: pulse']);

  act(() => {
    jest.advanceTimersByTime(199);
  });
  expect(calls).toHaveLength(2);

  act(() => {
    jest.advanceTimersByTime(1);
  });
  expect(calls.slice(2)).toEqual(['haptic: impact', 'beat: dim']);

  act(() => {
    jest.advanceTimersByTime(200);
  });
  expect(calls).toEqual([
    'haptic: alarm',
    'beat: pulse',
    'haptic: impact',
    'beat: dim',
    'haptic: impact',
    'beat: dim'
  ]);

  unsubscribe();
});

it('drops the pending beats when the completion is cancelled', async () => {
  const { RestTimerHost } = await hostPromise;
  const { subscribeToRestTimerCompletionBeats } = await beatsPromise;
  const unsubscribe = subscribeToRestTimerCompletionBeats(beat => {
    calls.push(`beat: ${beat}`);
  });

  render(<RestTimerHost />);
  await act(async () => {
    await Promise.resolve();
  });

  act(() => {
    void feedback?.complete({ showMessage: false });
    void feedback?.cancel();
    jest.advanceTimersByTime(400);
  });

  expect(calls).toEqual(['haptic: alarm', 'beat: pulse']);

  unsubscribe();
});
