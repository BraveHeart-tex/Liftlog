import { render } from '@testing-library/react-native';
import { BackHandler } from 'react-native';

jest.doMock('@/src/theme/app-theme-provider', () => ({
  useAppTheme: () => ({ colors: { card: '#fff' } })
}));
jest.doMock('@gorhom/bottom-sheet', () =>
  jest.requireActual('@gorhom/bottom-sheet/mock')
);

const sheetPromise = import('@/src/components/ui/bottom-sheet');
const gorhomPromise = import('@gorhom/bottom-sheet');

afterEach(() => {
  jest.restoreAllMocks();
});

test('an open sheet consumes Android Back and releases the handler when closed', async () => {
  const { BottomSheet } = await sheetPromise;
  const { BottomSheetModal } = await gorhomPromise;
  const dismiss = jest.spyOn(BottomSheetModal.prototype, 'dismiss');
  const remove = jest.fn();
  const subscribe = jest
    .spyOn(BackHandler, 'addEventListener')
    .mockReturnValue({ remove });
  const onClose = jest.fn();
  const { rerender } = render(
    <BottomSheet isOpen={false} onClose={onClose}>
      {null}
    </BottomSheet>
  );
  expect(subscribe).not.toHaveBeenCalled();

  rerender(
    <BottomSheet isOpen onClose={onClose}>
      {null}
    </BottomSheet>
  );
  expect(subscribe).toHaveBeenCalledWith(
    'hardwareBackPress',
    expect.any(Function)
  );
  dismiss.mockClear();
  const [, handleBack] = subscribe.mock.calls[0]!;
  expect(handleBack()).toBe(true);
  expect(dismiss).toHaveBeenCalledTimes(1);

  rerender(
    <BottomSheet isOpen={false} onClose={onClose}>
      {null}
    </BottomSheet>
  );
  expect(remove).toHaveBeenCalledTimes(1);
});

test('the sheet settles on the release spring without overshoot', async () => {
  const { BottomSheet } = await sheetPromise;
  const { BottomSheetModal } = await gorhomPromise;
  const { MOTION_SPRING } =
    await import('@/src/lib/animations/motion.constants');
  const screen = render(
    <BottomSheet isOpen onClose={jest.fn()}>
      {null}
    </BottomSheet>
  );

  expect(
    screen.UNSAFE_getByType(BottomSheetModal).props.animationConfigs
  ).toEqual({ ...MOTION_SPRING.release, overshootClamping: true });
});
