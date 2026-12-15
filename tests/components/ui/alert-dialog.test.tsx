import {
  act,
  fireEvent,
  render,
  screen,
  waitForElementToBeRemoved
} from '@testing-library/react-native';
import { BackHandler, Text } from 'react-native';

const alertDialogPromise = import('@/src/components/ui/alert-dialog');

afterEach(() => {
  jest.restoreAllMocks();
});

// Wrapped in an object: an async function would wait for a returned promise.
async function ask() {
  const { AlertDialogAccessibilityBoundary, AlertDialogHost, confirmDialog } =
    await alertDialogPromise;

  render(
    <>
      <AlertDialogAccessibilityBoundary>
        <Text>App content</Text>
      </AlertDialogAccessibilityBoundary>
      <AlertDialogHost />
    </>
  );

  let answer!: Promise<boolean>;

  act(() => {
    answer = confirmDialog({ title: 'Delete set?', confirmLabel: 'Delete' });
  });

  return { answer };
}

// A failing `toBeNull()` prints the whole fiber tree, which outlasts the timeout.
async function waitForClose() {
  await waitForElementToBeRemoved(() => screen.queryByText('Delete set?'));
}

async function askAndPress(name: string) {
  const { answer } = await ask();

  fireEvent.press(screen.getByRole('button', { name }));
  await waitForClose();

  return answer;
}

// Catches a confirm press being reported as the close that comes with it.
test('the confirm button accepts and closes the dialog', async () => {
  expect(await askAndPress('Delete')).toBe(true);
});

test('the cancel button declines', async () => {
  expect(await askAndPress('Cancel')).toBe(false);
});

test('Android Back declines', async () => {
  const subscribe = jest.spyOn(BackHandler, 'addEventListener');
  const { answer } = await ask();
  const [, handleBack] = subscribe.mock.calls.at(-1)!;

  act(() => {
    expect(handleBack()).toBe(true);
  });
  await waitForClose();

  expect(await answer).toBe(false);
});

test('content behind an open dialog is hidden from assistive technologies', async () => {
  const { answer } = await ask();

  expect(screen.getByRole('heading', { name: 'Delete set?' })).toBeTruthy();
  expect(
    screen.queryByText('App content', { includeHiddenElements: false })
  ).toBeNull();

  fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
  await waitForClose();
  await answer;

  expect(
    screen.getByText('App content', { includeHiddenElements: false })
  ).toBeTruthy();
});
