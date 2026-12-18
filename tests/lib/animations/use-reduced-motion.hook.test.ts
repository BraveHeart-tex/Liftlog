import { useReducedMotion } from '@/src/lib/animations/use-reduced-motion.hook';
import { act, renderHook } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

// Reanimated reads the system setting once at launch; the hook seeds from it.
jest.mock('react-native-reanimated', () => ({
  useReducedMotion: () => false
}));

type ReduceMotionListener = (enabled: boolean) => void;

describe('useReducedMotion', () => {
  let emitReduceMotionChanged: ReduceMotionListener;
  const remove = jest.fn();

  beforeEach(() => {
    remove.mockClear();
    jest.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation(((
      eventName: string,
      listener: ReduceMotionListener
    ) => {
      if (eventName === 'reduceMotionChanged') {
        emitReduceMotionChanged = listener;
      }

      return { remove };
    }) as unknown as typeof AccessibilityInfo.addEventListener);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Catches a hook that returns Reanimated's launch-time value forever.
  it('returns the new value after the system reports a Reduce Motion change', () => {
    const { result, unmount } = renderHook(() => useReducedMotion());
    expect(result.current).toBe(false);

    act(() => emitReduceMotionChanged(true));
    expect(result.current).toBe(true);

    // A screen opened after the change reads the current value, not the launch value.
    const { result: later, unmount: unmountLater } = renderHook(() =>
      useReducedMotion()
    );
    expect(later.current).toBe(true);

    act(() => emitReduceMotionChanged(false));
    expect(result.current).toBe(false);
    expect(later.current).toBe(false);

    unmountLater();
    unmount();
    expect(remove).toHaveBeenCalledTimes(1);
  });
});
