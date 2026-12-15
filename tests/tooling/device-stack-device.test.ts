import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkDeviceCommand } from '@/scripts/device-stack-validation.mjs';
import {
  PACKAGE,
  FOREIGN,
  SERIAL,
  harness,
  allCalls
} from '@/tests/tooling/device-stack-harness';

// `device` runs agent-device with the lease's flags before the command, so cdp's helper never
// receives them, and the slot Metro after it where the command picks a Metro.
const leaseFlags = (root: string, session: string) => [
  '--platform',
  'android',
  '--serial',
  SERIAL,
  '--session',
  session,
  '--config',
  join(root, '.device-stack', 'agent-device.json')
];
const agentDeviceCalls = (logPath: string, from: number) =>
  allCalls(logPath)
    .slice(from)
    .filter(call => call.name === 'agent-device');

test('device runs each allowed command on the lease, with the slot Metro for open, metro reload and cdp target discovery', async () => {
  const { root, port, stack, logPath } = await harness();
  const started = JSON.parse((await stack('start', '--json')).stdout);
  const metroPort = ['--metro-port', String(port)];
  const cdpUrl = ['--url', `http://127.0.0.1:${port}`];
  // Each allowed command with typical arguments, and what the wrapper appends.
  const cases: [string[], string[]][] = [
    [['alert', 'accept'], []],
    [['appstate'], []],
    [['back', '--settle'], []],
    [['cdp', 'target', 'list'], cdpUrl],
    [['cdp', 'target', 'select', 'target-1'], cdpUrl],
    [['cdp', 'runtime', 'eval', '--expr', '1+1'], []],
    [['click', '@e1'], []],
    [['clipboard', 'read'], []],
    [['close'], []],
    [['diff', 'snapshot'], []],
    [['fill', '@e2', '100'], []],
    [['find', 'Workout', 'click'], []],
    [['focus', '10', '20'], []],
    [['gesture', 'swipe', 'left'], []],
    [['get', 'text', '@e3'], []],
    [['home'], []],
    [['is', 'visible', 'id=today-screen'], []],
    [['keyboard', 'dismiss'], []],
    [['longpress', '@e4'], []],
    [['metro', 'reload'], metroPort],
    [['open', PACKAGE, '--relaunch'], metroPort],
    [['open', 'liftlog:///workouts', '--timeout', '5000'], metroPort],
    [['open', PACKAGE, 'liftlog:///exercises', '--json'], metroPort],
    [['orientation', 'portrait'], []],
    [['press', 'label="Start"', '--settle'], []],
    [['react-devtools', 'status'], []],
    [['react-native', 'dismiss-overlay'], []],
    [['record', 'stop'], []],
    [['screenshot', '.device-stack/shot.png'], []],
    [['scroll', 'down'], []],
    [['settings', 'animations', 'off'], []],
    [['snapshot', '-i'], []],
    [['swipe', '1', '2', '3', '4'], []],
    [['type', 'Bench'], []],
    [['wait', 'text', 'Workout'], []]
  ];

  expect(started.session).toBe(`liftlog-${started.lease.id}`);

  for (const [args, metro] of cases) {
    const before = allCalls(logPath).length;

    const run = await stack('device', ...args);

    expect(run.status).toBe(0);
    expect(agentDeviceCalls(logPath, before).map(call => call.args)).toEqual([
      [...leaseFlags(root, started.session), ...args, ...metro]
    ]);
  }

  expect(
    readFileSync(join(root, '.device-stack', 'agent-device.json'), 'utf8')
  ).toBe('{}\n');
}, 60_000);

// Every spelling of the flags that select a device, app, session, Metro, config, daemon or
// remote endpoint.
const TARGETING_FLAGS = [
  '--platform',
  '--target',
  '--device',
  '--udid',
  '--serial',
  '--ios-simulator-device-set',
  '--android-device-allowlist',
  '--app',
  '--target-app',
  '--activity',
  '--launch-args',
  '--session',
  '--session-lock',
  '--session-isolation',
  '--metro-host',
  '--metro-port',
  '--bundle-url',
  '--launch-url',
  '--url',
  '--config',
  '--remote-config',
  '--state-dir',
  '--daemon-base-url',
  '--daemon-auth-token',
  '--daemon-transport',
  '--daemon-server-mode',
  '--remote',
  '--tenant',
  '--run-id',
  '--lease-id',
  '--lease-backend',
  '--provider',
  '--provider-session',
  '--header'
];

test('device validation refuses every targeting flag as --flag value and --flag=value', () => {
  for (const flag of TARGETING_FLAGS) {
    for (const [command, ...args] of [
      ['snapshot', flag, 'other'],
      ['press', '@e1', `${flag}=other`]
    ]) {
      expect(() =>
        checkDeviceCommand(command, args, PACKAGE, 'liftlog')
      ).toThrow(`REFUSED: ${flag} selects a target`);
    }
  }
});

test('device validation refuses commands outside the allowlist, close --shutdown and --', () => {
  const attempts: [string[], string][] = [
    [['boot'], '`boot` is not a lease command'],
    [['install', '/tmp/other.apk'], '`install` is not a lease command'],
    [['connect', 'cloud'], '`connect` is not a lease command'],
    [['proxy'], '`proxy` is not a lease command'],
    [['batch', '--steps', '[]'], '`batch` is not a lease command'],
    [['replay', 'flow.ad'], '`replay` is not a lease command'],
    [['devices'], '`devices` is not a lease command'],
    [['shutdown'], '`shutdown` is not a lease command'],
    [
      ['reinstall', PACKAGE, '/tmp/other.apk'],
      '`reinstall` is not a lease command'
    ],
    [['daemon', 'stop'], '`daemon` is not a lease command'],
    [['session', 'list'], '`session` is not a lease command'],
    [
      ['metro', 'prepare', '--public-base-url', 'http://example.com'],
      'metro takes only reload'
    ],
    [['close', '--shutdown'], 'close --shutdown stops the emulator'],
    [['snapshot', '--', '--serial', FOREIGN], '`--` is not accepted'],
    [[], 'no command is not a lease command']
  ];

  for (const [[command, ...args], reason] of attempts) {
    expect(() => checkDeviceCommand(command, args, PACKAGE, 'liftlog')).toThrow(
      `REFUSED: ${reason}`
    );
  }
});

test('device CLI refuses a targeting flag before agent-device runs', async () => {
  const { stack, logPath } = await harness();
  await stack('start');
  const before = allCalls(logPath).length;

  const run = await stack('device', 'snapshot', '--serial', 'other');

  expect(run.status).toBe(1);
  expect(run.stderr).toContain('REFUSED: --serial selects a target');
  expect(agentDeviceCalls(logPath, before)).toEqual([]);
});

test('device keeps AGENT_DEVICE_* variables of the caller from agent-device', async () => {
  const { root, stackIn, logPath, stack } = await harness();
  const { session } = JSON.parse((await stack('start', '--json')).stdout);
  const before = allCalls(logPath).length;

  const run = await stackIn(root, ['device', 'snapshot'], undefined, {
    AGENT_DEVICE_SESSION: 'other-session',
    AGENT_DEVICE_PLATFORM: 'ios',
    AGENT_DEVICE_CONFIG: '/tmp/other-config.json',
    AGENT_DEVICE_DAEMON_BASE_URL: 'http://example.com',
    AGENT_DEVICE_DAEMON_AUTH_TOKEN: 'token'
  });

  expect(run.status).toBe(0);
  expect(agentDeviceCalls(logPath, before)).toEqual([
    expect.objectContaining({
      args: [...leaseFlags(root, session), 'snapshot'],
      env: []
    })
  ]);
});

test('device validation refuses open targets outside the app and unknown open flags', () => {
  const attempts = [
    ['open'],
    ['open', 'com.android.settings'],
    ['open', 'Settings'],
    ['open', 'https://example.com'],
    ['open', 'intent://workouts#Intent;scheme=liftlog;end'],
    ['open', PACKAGE, 'https://example.com'],
    ['open', PACKAGE, 'liftlog:///workouts', 'liftlog:///exercises'],
    [
      'open',
      PACKAGE,
      'liftlog://expo-development-client/?url=http%3A%2F%2F10.0.2.2%3A8091'
    ],
    ['open', PACKAGE, '--launch-console', 'console.log']
  ];

  for (const [command, ...args] of attempts) {
    const reason = args.includes('--launch-console')
      ? 'open does not take --launch-console'
      : 'open takes com.borakaraca94.liftlog and liftlog:// app links only';
    expect(() => checkDeviceCommand(command, args, PACKAGE, 'liftlog')).toThrow(
      `REFUSED: ${reason}`
    );
  }
});

test('device exits with NO_LEASE before start and after stop without running agent-device', async () => {
  const { stack, logPath } = await harness();

  const before = await stack('device', 'snapshot');

  await stack('start');
  await stack('stop');
  const from = allCalls(logPath).length;
  const after = await stack('device', 'snapshot');

  for (const run of [before, after]) {
    expect(run.status).toBe(1);
    expect(run.stderr).toContain('NO_LEASE: ');
  }

  expect(before.calls.filter(call => call.name === 'agent-device')).toEqual([]);
  expect(agentDeviceCalls(logPath, from)).toEqual([]);
});
