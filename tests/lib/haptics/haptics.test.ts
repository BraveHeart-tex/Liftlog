import {
  triggerHapticAlarm,
  triggerHapticAlarmPulse,
  triggerHapticCommit,
  triggerHapticDestructive,
  triggerHapticDragEnd,
  triggerHapticDragStart,
  triggerHapticSelection,
  triggerHapticStart,
  triggerHapticSuccess,
  triggerHapticThreshold,
  triggerHapticToggle
} from '@/src/lib/haptics/haptics';
import {
  AndroidHaptics,
  ImpactFeedbackStyle,
  NotificationFeedbackType,
  impactAsync,
  notificationAsync,
  performAndroidHapticsAsync,
  selectionAsync
} from 'expo-haptics';
import { Platform } from 'react-native';

jest.mock('expo-haptics', () => ({
  ...jest.requireActual('expo-haptics'),
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  performAndroidHapticsAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve())
}));

type IosCall =
  | ['selection']
  | ['impact', ImpactFeedbackStyle]
  | ['notification', NotificationFeedbackType];

const semanticHelpers: [string, () => void, AndroidHaptics, IosCall][] = [
  [
    'selection tick',
    () => triggerHapticSelection(),
    AndroidHaptics.Segment_Tick,
    ['selection']
  ],
  [
    'scrubbing selection tick',
    () => triggerHapticSelection('scrub', { frequent: true }),
    AndroidHaptics.Segment_Frequent_Tick,
    ['selection']
  ],
  [
    'toggle on',
    () => triggerHapticToggle(true),
    AndroidHaptics.Toggle_On,
    ['selection']
  ],
  [
    'toggle off',
    () => triggerHapticToggle(false),
    AndroidHaptics.Toggle_Off,
    ['selection']
  ],
  [
    'gesture threshold',
    () => triggerHapticThreshold(),
    AndroidHaptics.Context_Click,
    ['impact', ImpactFeedbackStyle.Rigid]
  ],
  [
    'drag start',
    () => triggerHapticDragStart(),
    AndroidHaptics.Drag_Start,
    ['impact', ImpactFeedbackStyle.Medium]
  ],
  [
    'drag end',
    () => triggerHapticDragEnd(),
    AndroidHaptics.Gesture_End,
    ['impact', ImpactFeedbackStyle.Light]
  ],
  [
    'commit',
    () => triggerHapticCommit(),
    AndroidHaptics.Confirm,
    ['impact', ImpactFeedbackStyle.Light]
  ],
  [
    'success',
    () => triggerHapticSuccess(),
    AndroidHaptics.Confirm,
    ['notification', NotificationFeedbackType.Success]
  ],
  [
    'destructive',
    () => triggerHapticDestructive(),
    AndroidHaptics.Reject,
    ['notification', NotificationFeedbackType.Warning]
  ],
  [
    'start',
    () => triggerHapticStart(),
    AndroidHaptics.Long_Press,
    ['impact', ImpactFeedbackStyle.Medium]
  ]
];

let now = 0;

beforeEach(() => {
  jest.clearAllMocks();
  // Each test starts past the selection tick interval.
  now += 1000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
});

afterEach(() => {
  jest.restoreAllMocks();
});

function expectIosCall(call: IosCall) {
  const [kind, value] = call;

  if (kind === 'selection') {
    expect(selectionAsync).toHaveBeenCalledTimes(1);
  } else {
    expect(selectionAsync).not.toHaveBeenCalled();
  }

  if (kind === 'impact') {
    expect(impactAsync).toHaveBeenCalledTimes(1);
    expect(impactAsync).toHaveBeenCalledWith(value);
  } else {
    expect(impactAsync).not.toHaveBeenCalled();
  }

  if (kind === 'notification') {
    expect(notificationAsync).toHaveBeenCalledTimes(1);
    expect(notificationAsync).toHaveBeenCalledWith(value);
  } else {
    expect(notificationAsync).not.toHaveBeenCalled();
  }
}

describe('on Android', () => {
  test.each(semanticHelpers)(
    '%s plays its system haptic only',
    (_name, trigger, androidType) => {
      trigger();

      expect(performAndroidHapticsAsync).toHaveBeenCalledTimes(1);
      expect(performAndroidHapticsAsync).toHaveBeenCalledWith(androidType);
      expect(impactAsync).not.toHaveBeenCalled();
      expect(notificationAsync).not.toHaveBeenCalled();
      expect(selectionAsync).not.toHaveBeenCalled();
    }
  );

  test('the rest timer alarm keeps driving the vibration motor', () => {
    triggerHapticAlarm();
    triggerHapticAlarmPulse();

    expect(performAndroidHapticsAsync).not.toHaveBeenCalled();
    expect(notificationAsync).toHaveBeenCalledWith(
      NotificationFeedbackType.Warning
    );
    expect(impactAsync).toHaveBeenCalledWith(ImpactFeedbackStyle.Heavy);
  });
});

describe('on iOS', () => {
  beforeEach(() => {
    jest.replaceProperty(Platform, 'OS', 'ios');
  });

  test.each(semanticHelpers)(
    '%s plays its iOS feedback only',
    (_name, trigger, _androidType, iosCall) => {
      trigger();

      expect(performAndroidHapticsAsync).not.toHaveBeenCalled();
      expectIosCall(iosCall);
    }
  );
});

test('selection ticks play at most once per 40 ms', () => {
  triggerHapticSelection();
  now += 39;
  triggerHapticSelection();

  expect(performAndroidHapticsAsync).toHaveBeenCalledTimes(1);

  now += 1;
  triggerHapticSelection();

  expect(performAndroidHapticsAsync).toHaveBeenCalledTimes(2);
});

test('reports a failed haptic without throwing', async () => {
  const error = new Error('no actuator');
  const consoleError = jest.spyOn(console, 'error').mockImplementation();
  jest.mocked(performAndroidHapticsAsync).mockRejectedValueOnce(error);

  triggerHapticCommit('set completion');
  await Promise.resolve();
  await Promise.resolve();

  expect(consoleError).toHaveBeenCalledWith(
    'Failed to trigger set completion haptics',
    error
  );
});
