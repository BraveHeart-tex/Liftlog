import {
  appendFileSync,
  existsSync,
  readFileSync,
  renameSync,
  writeFileSync
} from 'node:fs';
import { delimiter, dirname, join } from 'node:path';
import {
  PACKAGE,
  FOREIGN,
  SERIAL,
  harness,
  allCalls,
  commands,
  expectTargeted,
  link,
  target,
  waitUntil
} from '@/tests/tooling/device-stack-harness';

// The script's OPEN_INTERVAL_MS.
const OPEN_INTERVAL_MS = 3000;
const adbCalls = (logPath: string, from: number) =>
  allCalls(logPath)
    .slice(from)
    .filter(call => call.name === 'adb');
const viewCalls = (logPath: string, from: number) =>
  adbCalls(logPath, from).filter(call =>
    call.args.includes('android.intent.action.VIEW')
  );
const viewIntent = (path: string, serial = SERIAL) => [
  '-s',
  serial,
  'shell',
  'am',
  'start',
  '-W',
  '-a',
  'android.intent.action.VIEW',
  '-d',
  `'liftlog:///${path}'`,
  PACKAGE
];

// Rapid deep links dropped the app to the dev launcher while pacing was only a prose rule.
test('concurrent opens on one lease send each link to its serial with the minimum spacing', async () => {
  const { stack, logPath } = await harness();
  expect((await stack('start')).status).toBe(0);
  const before = allCalls(logPath).length;

  const first = await stack('open', 'exercises');
  const concurrent = await Promise.all([
    stack('open', '/settings'),
    stack('open', 'workout')
  ]);

  expect([first, ...concurrent].map(run => run.status)).toEqual([0, 0, 0]);
  const opened = viewCalls(logPath, before);
  expect(opened).toHaveLength(3);
  const [seed, second, third] = opened;
  expect(seed.args).toEqual(viewIntent('exercises'));
  expect([second.args, third.args].sort()).toEqual(
    [viewIntent('settings'), viewIntent('workout')].sort()
  );
  expect(second.at - seed.at).toBeGreaterThanOrEqual(OPEN_INTERVAL_MS);
  expect(third.at - second.at).toBeGreaterThanOrEqual(OPEN_INTERVAL_MS);
}, 30_000);

test('an open waiting on a retired lease cannot forward its deep link', async () => {
  const { stack, hostDir, registry, logPath } = await harness();
  expect((await stack('start')).status).toBe(0);
  expect((await stack('open', 'exercises')).status).toBe(0);
  const [lease] = registry().leases;
  const before = allCalls(logPath).length;

  const waiting = stack('open', 'log');
  await waitUntil(() => registry().leases[0].usedAt !== lease.usedAt);

  // Replace the slot holder after the caller has recorded its use of the ready lease.
  const path = join(hostDir, 'registry.json');
  writeFileSync(
    path + '.replacement',
    JSON.stringify({ leases: [{ ...lease, id: 'replacement-lease' }] })
  );
  renameSync(path + '.replacement', path);

  const run = await waiting;
  expect(run.status).toBe(1);
  expect(run.stderr).toContain(`LEASE_LOST: lease ${lease.id}`);
  expect(viewCalls(logPath, before)).toEqual([]);
});

test('an open on another lease reaches its own serial during the first lease’s pacing wait', async () => {
  const { stack, stackIn, worktree, root, registry, logPath } = await harness(
    {},
    { limit: 2 }
  );
  const other = worktree();
  expect((await stack('start')).status).toBe(0);
  expect((await stackIn(other, ['start'])).status).toBe(0);
  const before = allCalls(logPath).length;
  expect((await stack('open', 'exercises')).status).toBe(0);
  const [first, second] = registry().leases;
  expect(first.root).toBe(root);
  expect(second.root).toBe(other);
  expect(second.serial).not.toBe(first.serial);

  const waiting = stack('open', 'log');
  await waitUntil(() => registry().leases[0].usedAt !== first.usedAt);
  const [paced, independent] = await Promise.all([
    waiting,
    stackIn(other, ['open', 'workout'])
  ]);

  expect([paced.status, independent.status]).toEqual([0, 0]);
  const opened = viewCalls(logPath, before);
  expect(opened.map(call => call.args)).toEqual([
    viewIntent('exercises', first.serial),
    viewIntent('workout', second.serial),
    viewIntent('log', first.serial)
  ]);
  expect(opened[2].at - opened[0].at).toBeGreaterThanOrEqual(OPEN_INTERVAL_MS);
  expect((await stackIn(other, ['stop'])).status).toBe(0);
}, 30_000);

test('open refuses URLs, dev-client links, quotes, spaces and extra arguments before adb runs', async () => {
  const { stack, logPath } = await harness();
  await stack('start');
  const before = allCalls(logPath).length;
  const attempts = [
    [],
    ['https://example.com'],
    ['liftlog:///workout'],
    ['expo-development-client/?url=http%3A%2F%2F10.0.2.2%3A8091'],
    ['workout active'],
    ["workout'; reboot; '"],
    ['workout', 'log']
  ];

  const runs = await Promise.all(attempts.map(args => stack('open', ...args)));

  for (const run of runs) {
    expect(run.status).toBe(1);
    expect(run.stderr).toContain('REFUSED: open ');
  }

  expect(adbCalls(logPath, before)).toEqual([]);
});

// The Recipe called adb without -s, so a second device or emulator received the command.
test('adb forwards only shell, exec-out and pull to the lease serial and refuses everything else before adb runs', async () => {
  const { stack, logPath } = await harness();
  const noLease = await stack('adb', 'shell', 'ls');
  expect(noLease.status).toBe(1);
  expect(noLease.stderr).toContain('NO_LEASE: ');
  await stack('start');
  const allowed = [
    ['shell', 'getprop', 'ro.product.model'],
    ['shell', 'pm', 'clear', PACKAGE],
    ['exec-out', 'run-as', PACKAGE, 'cat', 'files/SQLite/workout.db'],
    ['pull', '/sdcard/shot.png', '/tmp/shot.png']
  ];

  for (const args of allowed) {
    const before = allCalls(logPath).length;

    const run = await stack('adb', ...args);

    expect(run.status).toBe(0);
    expect(adbCalls(logPath, before).map(call => call.args)).toEqual([
      ['-s', SERIAL, ...args]
    ]);
  }

  const before = allCalls(logPath).length;
  const refused = [
    [],
    ['-s', FOREIGN, 'shell', 'ls'],
    ['-d', 'shell', 'ls'],
    ['-e', 'shell', 'ls'],
    ['-t', '1', 'shell', 'ls'],
    ['-H', 'example.com', 'shell', 'ls'],
    ['install', '/tmp/other.apk'],
    ['install-multiple', '/tmp/a.apk'],
    ['uninstall', PACKAGE],
    ['root'],
    ['unroot'],
    ['reboot'],
    ['forward', 'tcp:8081', 'tcp:8081'],
    ['reverse', 'tcp:8081', 'tcp:8081'],
    ['emu', 'kill'],
    ['start-server'],
    ['kill-server'],
    ['devices'],
    ['connect', 'example.com:5555'],
    ['shell', 'reboot'],
    ['shell', 'su', '0', 'ls'],
    ['shell', 'ls; reboot'],
    ['shell', 'setprop', 'debug.liftlog.lease', 'other'],
    ['shell', 'svc', 'power', 'shutdown'],
    ['exec-out', 'pm', 'install', '/data/local/tmp/other.apk'],
    ['shell', 'cmd', 'package', 'uninstall', PACKAGE]
  ];

  const runs = await Promise.all(refused.map(args => stack('adb', ...args)));

  runs.forEach(run => {
    expect(run.status).toBe(1);
    expect(run.stderr).toContain('REFUSED: adb ');
  });
  expect(adbCalls(logPath, before)).toEqual([]);
}, 30_000);

test('logs prints at most the requested number of matching lines of the JS or Metro log', async () => {
  const { stack, recorded } = await harness();
  await stack('start');
  const { jsLogs, metro } = recorded();
  writeFileSync(
    jsLogs.log,
    Array.from({ length: 80 }, (_, line) => `js ${line}\n`).join('')
  );
  appendFileSync(metro.log, 'bundled\nwarning one\nwarning two\n');

  const tail = await stack('logs', '--lines', '3');
  const fallback = await stack('logs');
  const grep = await stack('logs', 'js', '--grep', '^js 1', '--lines', '2');
  const metroTail = await stack('logs', 'metro', '--lines', '1');
  const bad = await Promise.all([
    stack('logs', '--lines', '0'),
    stack('logs', '--lines', '501'),
    stack('logs', 'other')
  ]);

  expect(tail.stdout).toBe('js 77\njs 78\njs 79\n');
  expect(fallback.stdout.split('\n').filter(Boolean)).toHaveLength(50);
  expect(grep.stdout).toBe('js 18\njs 19\n');
  expect(metroTail.stdout).toBe('warning two\n');
  bad.forEach(run => expect(run.status).toBe(1));
});

// The JS log appended across runs, so a new lease showed the previous lease's errors.
test('a new lease starts with empty JS and Metro logs and keeps the last Metro log', async () => {
  const { root, stack, recorded } = await harness();
  await stack('start');
  const { jsLogs, metro } = recorded();
  appendFileSync(jsLogs.log, 'stale js\n');
  appendFileSync(metro.log, 'stale metro\n');
  await stack('stop');

  await stack('start');

  expect(readFileSync(jsLogs.log, 'utf8')).not.toContain('stale');
  expect(readFileSync(metro.log, 'utf8')).not.toContain('stale');
  expect(
    readFileSync(join(root, '.device-stack', 'metro.previous.log'), 'utf8')
  ).toContain('stale metro');
  expect((await stack('logs')).stdout).not.toContain('stale');
  expect((await stack('logs', 'metro')).stdout).not.toContain('stale');
});

// The route map pulled the app database by hand, so a query could read another device's copy.
test('sql without a ready lease exits with NO_LEASE and writes nothing', async () => {
  const { stack, root, logPath } = await harness();
  const before = allCalls(logPath).length;

  const noLease = await stack('sql', 'SELECT id FROM workout_templates');

  expect(noLease.status).toBe(1);
  expect(noLease.stderr).toContain('NO_LEASE: ');
  expect(existsSync(join(root, '.device-stack', 'db'))).toBe(false);
  expect(allCalls(logPath).slice(before)).toEqual([]);
});

// The template boots with every animation scale at 0, which Reanimated reads as reduced
// motion, so a check of press or transition motion never saw it.
test('motion sets the three animation scales on the lease serial only and reopens the app on its Metro', async () => {
  const { stack, logPath } = await harness();
  const noLease = await stack('motion', 'on');
  expect(noLease.status).toBe(1);
  expect(noLease.stderr).toContain('NO_LEASE: ');
  const { session, port } = JSON.parse((await stack('start', '--json')).stdout);
  const scales = (value: string) =>
    [
      'window_animation_scale',
      'transition_animation_scale',
      'animator_duration_scale'
    ].map(
      scale => `adb -s ${SERIAL} shell settings put global ${scale} ${value}`
    );

  for (const [mode, value] of [
    ['on', '1'],
    ['off', '0']
  ]) {
    const before = allCalls(logPath).length;

    const run = await stack('motion', mode);

    expect(run.status).toBe(0);
    const calls = allCalls(logPath).slice(before);
    expect(
      commands(calls).filter(call => call.includes(' settings put '))
    ).toEqual(scales(value));
    expect(commands(calls)).toContain(
      `agent-device open ${PACKAGE} ${link(port)} --relaunch --metro-port ${port} ${target(session)}`
    );
    expectTargeted(calls, session);
  }

  const before = allCalls(logPath).length;
  const refused = [[], ['sideways'], ['--on'], ['on', 'off']];

  const runs = await Promise.all(refused.map(args => stack('motion', ...args)));

  runs.forEach(run => expect(run.status).toBe(1));
  expect(allCalls(logPath).slice(before)).toEqual([]);
}, 30_000);

// A screenshot after a held press landed after the long press had navigated, so no check
// could see or measure a pressed state. A dim without scale read ratio 1, the same as a press
// that never registered, so the crops were stacked and compared by hand.
test('capture-press holds the one control with the label, stacks and compares its crops, on the lease serial only', async () => {
  const rect = { x: 25, y: 743, width: 671, height: 115 };
  const { stack, stackIn, root, env, logPath, editFake } = await harness({
    snapshotNodes: [
      { label: 'Bench Press, Chest', hittable: true, rect },
      { label: 'Bench Press, Chest', hittable: null, rect },
      { label: 'Go back', hittable: true, rect },
      { label: 'Go back', hittable: true, rect }
    ],
    widths: { rest: 671, pressed: 651 },
    diffPixels: 3120
  });
  const { session } = JSON.parse((await stack('start', '--json')).stdout);
  const before = allCalls(logPath).length;

  const run = await stack('capture-press', 'Bench Press, Chest');

  expect(run.status).toBe(0);
  const output = JSON.parse(run.stdout);
  expect(output).toMatchObject({
    restWidth: 671,
    pressedWidth: 651,
    ratio: 0.97,
    diffPixels: 3120
  });
  expect(output).not.toHaveProperty('unchanged');
  const screenshots = join(root, '.device-stack', 'screenshots');
  const images = [output.rest, output.pressed, output.stacked];
  images.forEach(path => expect(readFileSync(path, 'utf8')).toBe('png'));
  expect(images.map(path => dirname(path))).toEqual(
    images.map(() => screenshots)
  );
  const calls = allCalls(logPath).slice(before);
  const remote = '/data/local/tmp/liftlog-capture-press.png';
  expect(commands(calls.filter(call => call.name === 'adb'))).toEqual([
    `adb -s ${SERIAL} shell screencap -p ${remote}`,
    `adb -s ${SERIAL} pull ${remote} ${output.rest}`,
    `adb -s ${SERIAL} shell input swipe 361 801 361 801 300 & sleep 0.22; screencap -p ${remote}; wait`,
    `adb -s ${SERIAL} pull ${remote} ${output.pressed}`
  ]);
  // One magick pass crops both screenshots to the control and writes the stacked crop.
  const magick = calls.filter(call => call.name === 'magick');
  expect(magick.map(call => call.args.slice(0, 4))).toEqual([
    [output.rest, output.pressed, '-crop', '671x115+25+743']
  ]);
  expect(magick[0].args).toContain(output.stacked);
  expectTargeted(calls, session);

  // A dim without scale changes pixels only; nothing changed at all is flagged, still exit 0.
  for (const [diffPixels, unchanged] of [
    [412, undefined],
    [0, true]
  ] as const) {
    editFake(state => {
      state.widths = { rest: 671, pressed: 671 };
      state.diffPixels = diffPixels;
    });

    const same = await stack('capture-press', 'Bench Press, Chest');

    expect(same.status).toBe(0);
    const sameOutput = JSON.parse(same.stdout);
    expect(sameOutput).toMatchObject({ ratio: 1, diffPixels });
    expect(sameOutput.unchanged).toBe(unchanged);
  }

  const refusedBefore = allCalls(logPath).length;

  for (const [label, count] of [
    ['Squat', 0],
    ['Go back', 2]
  ] as const) {
    const refused = await stack('capture-press', label);

    expect(refused.status).toBe(1);
    expect(refused.stderr).toContain(
      `REFUSED: capture-press needs exactly one control labeled "${label}", and the snapshot has ${count}`
    );
  }

  // Without ImageMagick it fails before touching the device.
  const noMagick = await stackIn(
    root,
    ['capture-press', 'Go back'],
    undefined,
    {
      PATH: (env.PATH ?? '')
        .split(delimiter)
        .filter((entry: string) => !existsSync(join(entry, 'magick')))
        .join(delimiter)
    }
  );

  expect(noMagick.status).toBe(1);
  expect(noMagick.stderr).toContain('ImageMagick');
  expect(
    allCalls(logPath)
      .slice(refusedBefore)
      .filter(call => call.name !== 'agent-device')
  ).toEqual([]);
}, 30_000);
