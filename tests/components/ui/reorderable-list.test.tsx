import { ReorderableList } from '@/src/components/ui/reorderable-list';
import { act, render } from '@testing-library/react-native';
import { AndroidHaptics, performAndroidHapticsAsync } from 'expo-haptics';
import type { ReorderableListProps } from 'react-native-reorderable-list';

jest.mock('expo-haptics', () => ({
  ...jest.requireActual('expo-haptics'),
  performAndroidHapticsAsync: jest.fn(() => Promise.resolve())
}));

// The library list needs native gesture and layout hosts; the test captures the
// drag callbacks it would call instead.
let mockListProps: ReorderableListProps<string> | undefined;
jest.mock('react-native-reorderable-list', () => ({
  ...jest.requireActual('react-native-reorderable-list'),
  __esModule: true,
  default: (props: ReorderableListProps<string>) => {
    mockListProps = props;

    return null;
  }
}));

function listProps() {
  if (!mockListProps) {
    throw new Error('ReorderableList did not render the library list');
  }

  return mockListProps;
}

/** Calls a drag callback; its `runOnJS` work is a microtask the fake timers hold. */
function drag(callback: (props: ReorderableListProps<string>) => void) {
  act(() => {
    callback(listProps());
    jest.runAllTicks();
  });
}

function playedHaptics() {
  return jest
    .mocked(performAndroidHapticsAsync)
    .mock.calls.map(([type]) => type);
}

// The selection tick throttle is module state; each test starts its clock well
// past the previous test's last tick.
let testClock = 0;

beforeEach(() => {
  testClock += 60_000;
  jest.useFakeTimers({ now: testClock });
  jest.mocked(performAndroidHapticsAsync).mockClear();
  render(
    <ReorderableList
      data={['bench', 'squat', 'row']}
      keyExtractor={item => item}
      renderItem={() => null}
      onReorder={jest.fn()}
    />
  );
});

afterEach(() => {
  jest.useRealTimers();
});

// Catches a reorder that picks up, crosses slots or drops without feedback.
test('reordering plays pickup, slot and drop haptics', () => {
  drag(props => props.onDragStart?.({ index: 0 }));
  jest.advanceTimersByTime(100);
  drag(props => props.onIndexChange?.({ index: 1 }));
  jest.advanceTimersByTime(100);
  drag(props => props.onIndexChange?.({ index: 2 }));
  drag(props => props.onDragEnd?.({ from: 0, to: 2 }));

  expect(playedHaptics()).toEqual([
    AndroidHaptics.Drag_Start,
    AndroidHaptics.Segment_Tick,
    AndroidHaptics.Segment_Tick,
    AndroidHaptics.Gesture_End
  ]);
});

// Catches a fast drag across several rows buzzing once per frame.
test('slot ticks never repeat within 40 ms', () => {
  drag(props => props.onDragStart?.({ index: 0 }));
  jest.advanceTimersByTime(100);
  drag(props => props.onIndexChange?.({ index: 1 }));
  jest.advanceTimersByTime(39);
  drag(props => props.onIndexChange?.({ index: 2 }));

  expect(playedHaptics()).toEqual([
    AndroidHaptics.Drag_Start,
    AndroidHaptics.Segment_Tick
  ]);

  jest.advanceTimersByTime(1);
  drag(props => props.onIndexChange?.({ index: 1 }));

  expect(playedHaptics()).toEqual([
    AndroidHaptics.Drag_Start,
    AndroidHaptics.Segment_Tick,
    AndroidHaptics.Segment_Tick
  ]);
});
