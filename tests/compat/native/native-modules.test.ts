import appConfig from '@/app.json';
import {
  getThemePreference,
  setThemePreference
} from '@/src/theme/theme-preference';
import { captureException, startSpan } from '@sentry/react-native';
import { getInfoAsync } from 'expo-file-system';
import { getPermissionsAsync } from 'expo-notifications';

// Catches a native module that stops loading under Jest through jest-expo defaults
// or its shared mock in tests/mocks.
test('native modules load and answer one call each', async () => {
  setThemePreference('dark');
  expect(getThemePreference()).toBe('dark');

  // jest-expo's default expo-file-system mock exposes the legacy functions only;
  // File and Paths are absent under Jest.
  await expect(getInfoAsync('file:///probe')).resolves.toEqual(
    expect.objectContaining({ exists: true })
  );

  await expect(getPermissionsAsync()).resolves.toEqual(
    expect.objectContaining({ status: expect.any(String) })
  );

  expect(startSpan({ name: 'compat probe' }, () => 'span result')).toBe(
    'span result'
  );
  expect(() => captureException(new Error('compat probe'))).not.toThrow();
});

// Catches Health Connect coming back into the Android config after its removal.
test('the Android config requests no Health Connect permission or plugin', () => {
  const { android, plugins } = appConfig.expo;
  const pluginNames = plugins.map(plugin =>
    Array.isArray(plugin) ? plugin[0] : plugin
  );
  const permissions = [...android.permissions, ...android.blockedPermissions];

  expect(pluginNames).not.toContain('react-native-health-connect');

  for (const permission of [
    'android.permission.health.READ_STEPS',
    'android.permission.health.READ_HEALTH_DATA_HISTORY',
    'android.permission.health.READ_HEALTH_DATA_IN_BACKGROUND'
  ]) {
    expect(permissions).not.toContain(permission);
  }
});
