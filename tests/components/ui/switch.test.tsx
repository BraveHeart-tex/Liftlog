import { Switch } from '@/src/components/ui/switch';
import { triggerHapticToggle } from '@/src/lib/haptics/haptics';
import { fireEvent, render, screen } from '@testing-library/react-native';

jest.mock('@/src/lib/haptics/haptics', () => ({
  triggerHapticToggle: jest.fn()
}));
jest.mock('@/src/theme/app-theme-provider', () => ({
  useAppTheme: () => ({
    colors: { foreground: '#000', muted: '#888', primary: '#f60' }
  })
}));

beforeEach(() => {
  jest.clearAllMocks();
});

test.each([
  [false, true],
  [true, false]
])(
  'pressing a switch that is %s plays the toggle haptic for %s',
  async (checked, nextChecked) => {
    const onCheckedChange = jest.fn();
    await render(
      <Switch
        accessibilityLabel="Sound"
        checked={checked}
        onCheckedChange={onCheckedChange}
      />
    );

    fireEvent.press(screen.getByRole('switch', { name: 'Sound' }));

    expect(triggerHapticToggle).toHaveBeenCalledTimes(1);
    expect(triggerHapticToggle).toHaveBeenCalledWith(
      nextChecked,
      expect.any(String)
    );
    expect(onCheckedChange).toHaveBeenCalledWith(nextChecked);
  }
);

test('a disabled switch plays no haptic', async () => {
  await render(
    <Switch
      accessibilityLabel="Sound"
      checked={false}
      disabled
      onCheckedChange={jest.fn()}
    />
  );

  fireEvent.press(screen.getByRole('switch', { name: 'Sound' }));

  expect(triggerHapticToggle).not.toHaveBeenCalled();
});
