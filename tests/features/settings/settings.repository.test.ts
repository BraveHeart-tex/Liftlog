import {
  SETTINGS_DEFAULTS,
  SETTINGS_KEYS,
  mapSettingsRows
} from '@/src/features/settings/settings.repository';
import assert from 'node:assert/strict';

test('maps missing settings to defaults', () => {
  assert.deepEqual(mapSettingsRows([]), {
    ...SETTINGS_DEFAULTS,
    restTimerPresets: []
  });
});

test('maps invalid settings to defaults', () => {
  const settings = mapSettingsRows([
    { key: SETTINGS_KEYS.weightUnit, value: 'stone' },
    { key: SETTINGS_KEYS.restTimerDuration, value: '10 seconds' },
    { key: SETTINGS_KEYS.restTimerPresets, value: '{invalid' }
  ]);

  assert.deepEqual(settings, {
    ...SETTINGS_DEFAULTS,
    restTimerPresets: []
  });
});

test('maps valid settings values', () => {
  const settings = mapSettingsRows([
    { key: SETTINGS_KEYS.weightUnit, value: 'lb' },
    { key: SETTINGS_KEYS.restTimerDuration, value: '120' },
    {
      key: SETTINGS_KEYS.restTimerPresets,
      value: JSON.stringify([
        { id: 'preset-1', name: ' Two minutes ', durationSeconds: 120 }
      ])
    },
    { key: SETTINGS_KEYS.restTimerNotificationsEnabled, value: 'true' }
  ]);

  assert.deepEqual(settings, {
    weightUnit: 'lb',
    restTimerDuration: 120,
    restTimerPresets: [
      { id: 'preset-1', name: 'Two minutes', durationSeconds: 120 }
    ],
    restTimerNotificationsEnabled: true
  });
});

// Catches a step goal or steps toggle leaking back from rows older versions stored.
test('ignores stored step settings', () => {
  const settings = mapSettingsRows([
    { key: 'settings.health_connect_steps_enabled', value: 'true' },
    { key: 'settings.step_goal', value: '15000' },
    { key: 'settings.steps_last_sync_at', value: '1700000000000' }
  ]);

  assert.deepEqual(settings, {
    ...SETTINGS_DEFAULTS,
    restTimerPresets: []
  });
  assert.deepEqual(
    Object.values(SETTINGS_KEYS).filter(key => key.includes('step')),
    []
  );
});
