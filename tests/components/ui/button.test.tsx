import { Button } from '@/src/components/ui/button';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { getAnimatedStyle } from 'react-native-reanimated';

let mockReduceMotion = false;

jest.mock('@/src/lib/animations/use-reduced-motion.hook', () => ({
  useReducedMotion: () => mockReduceMotion
}));

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
  mockReduceMotion = false;
});

test('updates the explicit accessibility label and busy state when loading ends', async () => {
  const { rerender } = await render(
    <Button loading loadingLabel="Loading templates...">
      Start Workout
    </Button>
  );

  expect(screen.getByRole('button', { busy: true })).toHaveProp(
    'accessibilityLabel',
    'Loading templates...'
  );

  await rerender(<Button>Start Workout</Button>);

  expect(screen.getByRole('button', { busy: false })).toHaveProp(
    'accessibilityLabel',
    'Start Workout'
  );
});

type TestInstance = ReturnType<typeof screen.getByRole>;

// The scaling surface is the button's nearest host ancestor.
function pressedScale() {
  let node: TestInstance | null = screen.getByRole('button').parent;

  while (node && typeof node.type !== 'string') {
    node = node.parent;
  }

  const { transform } = getAnimatedStyle(node!) as {
    transform: { scale: number }[];
  };

  return transform[0].scale;
}

async function holdPress() {
  await render(<Button>Save</Button>);
  fireEvent(screen.getByRole('button'), 'pressIn');
  act(() => {
    jest.advanceTimersByTime(500);
  });
}

test('compresses a held press', async () => {
  await holdPress();

  expect(pressedScale()).toBeCloseTo(0.97, 2);
});

// Regression: a reduced-motion press must not scale.
test('does not scale a held press under Reduce Motion', async () => {
  mockReduceMotion = true;
  await holdPress();

  expect(pressedScale()).toBe(1);
});
