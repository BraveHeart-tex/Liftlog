import { execFileSync, spawn } from 'node:child_process';
import {
  chmodSync,
  constants,
  copyFileSync,
  cpSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';

// Compare the real checkout to a fixture with the same native inputs under test and
// fewer dependencies to discover. Mutations reuse fixture copies between runs.
// Every run uses a fake `java` and a private Gradle user home.
const script = resolve('scripts/device-stack.mjs');
const javascriptFile = 'src/app/workout/_layout.tsx';
const fakeJava = `#!/bin/sh
echo "openjdk version \\"\${FAKE_JAVA_VERSION:-17.0.12}\\"" >&2
`;
// Preloaded into every build-key run: with REUSE_FINGERPRINT set, @expo/fingerprint
// returns that hash without running; otherwise each real run appends its checkout to
// FINGERPRINT_RUNS.
const fingerprintHook = `const Module = require('node:module');
const { appendFileSync, writeFileSync } = require('node:fs');
const load = Module._load;
Module._load = function (request, ...rest) {
  if (request !== '@expo/fingerprint') {
    return load.call(this, request, ...rest);
  }
  const reuse = process.env.REUSE_FINGERPRINT;
  if (reuse) {
    return { createFingerprintAsync: async () => ({ hash: reuse }) };
  }
  const fingerprint = load.call(this, request, ...rest);
  return {
    createFingerprintAsync: async (...args) => {
      appendFileSync(process.env.FINGERPRINT_RUNS, process.cwd() + '\\n');
      const result = await fingerprint.createFingerprintAsync(...args);
      if (process.env.FINGERPRINT_SOURCES) {
        writeFileSync(process.env.FINGERPRINT_SOURCES, JSON.stringify(result.sources));
      }
      return result;
    }
  };
};
`;
const concurrency = 2;

let dir: string;
let template: string;
let gradleHome: string;
let baseline: BuildKey;
let fixtureBaseline: BuildKey;
let baselineRun: Promise<BuildKey>;

type BuildKey = { key: string; inputs: Record<string, string> };
type FingerprintSource = {
  filePath?: string;
  reasons: string[];
};

function buildKey(root: string, extraEnv: Record<string, string> = {}) {
  return new Promise<BuildKey>((done, fail) => {
    const env: NodeJS.ProcessEnv = {
      ...process.env,
      PATH: `${join(dir, 'bin')}${delimiter}${process.env.PATH}`,
      GRADLE_USER_HOME: gradleHome,
      FINGERPRINT_RUNS: join(dir, 'fingerprint-runs'),
      ...extraEnv
    };

    delete env.JAVA_HOME;
    env.FINGERPRINT_SOURCES = extraEnv.FINGERPRINT_SOURCES;

    if (!('REUSE_FINGERPRINT' in extraEnv)) {
      delete env.REUSE_FINGERPRINT;
    }

    if (!('EXPO_USE_COMMUNITY_AUTOLINKING' in extraEnv)) {
      delete env.EXPO_USE_COMMUNITY_AUTOLINKING;
    }

    const child = spawn(
      process.execPath,
      ['--require', join(dir, 'fingerprint-hook.cjs'), script, 'build-key'],
      {
        cwd: root,
        env
      }
    );
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', chunk => (stdout += chunk));
    child.stderr.on('data', chunk => (stderr += chunk));
    child.on('close', status =>
      status === 0
        ? done(JSON.parse(stdout))
        : fail(new Error(`build-key exited ${status}: ${stderr}`))
    );
  });
}

// At most `concurrency` build-key runs at once.
let free = concurrency;
const queue: (() => void)[] = [];

async function limited<T>(task: () => Promise<T>) {
  if (free > 0) {
    free--;
  } else {
    await new Promise<void>(start => queue.push(start));
  }

  try {
    return await task();
  } finally {
    const next = queue.shift();

    if (next) {
      next();
    } else {
      free++;
    }
  }
}

// A copy of the focused fixture under `name`.
function checkout(name: string) {
  const root = join(dir, name);
  cpSync(template, root, {
    recursive: true,
    verbatimSymlinks: true,
    mode: constants.COPYFILE_FICLONE
  });

  return root;
}

const appendLine = (contents: string) => `${contents}\n// changed\n`;

// Each case's key, by case name; filled in beforeAll.
const keys = new Map<string, Promise<string>>();

const changed: [string, string, (contents: string) => string][] = [
  [
    'a native field in app.json',
    'app.json',
    contents => {
      const config = JSON.parse(contents);
      config.expo.android.permissions.push('android.permission.CAMERA');

      return JSON.stringify(config, null, 2);
    }
  ],
  ['a config plugin', 'plugins/with-android-release-signing.js', appendLine],
  [
    'a plugin-copied Gradle file',
    'plugins/android/liftlog-release-signing.gradle',
    appendLine
  ],
  [
    "a local module's Android source",
    'modules/liftlog-updater/android/src/main/java/expo/modules/liftlogupdater/ApkVerification.kt',
    appendLine
  ]
];

// Reuse the checkout fingerprint for cases that change only inputs outside it.
async function reusingBaseline(extraEnv: Record<string, string>) {
  const { inputs } = await baselineRun;

  return limited(() =>
    buildKey(resolve('.'), {
      ...extraEnv,
      REUSE_FINGERPRINT: inputs.fingerprint
    })
  );
}

// Checkouts of the runs that compute a real fingerprint.
const realRuns: string[] = [];

function real(root: string, extraEnv?: Record<string, string>) {
  realRuns.push(root);

  return buildKey(root, extraEnv);
}

function startCases() {
  const availableCheckouts: string[] = [];
  let checkoutCount = 0;

  function editedBuild(path: string, change: (contents: string) => string) {
    return limited(async () => {
      const root =
        availableCheckouts.pop() ?? checkout(`edited-${checkoutCount++}`);
      const file = join(root, path);
      const original = readFileSync(file);

      try {
        writeFileSync(file, change(original.toString('utf8')));

        return await real(root);
      } finally {
        writeFileSync(file, original);
        availableCheckouts.push(root);
      }
    });
  }

  const cases: [string, () => Promise<BuildKey>][] = [
    ...changed.map(
      ([name, path, change]): [string, () => Promise<BuildKey>] => [
        name,
        () => editedBuild(path, change)
      ]
    ),
    ['jdk', () => reusingBaseline({ FAKE_JAVA_VERSION: '21.0.4' })],
    [
      'autolinking',
      () => reusingBaseline({ EXPO_USE_COMMUNITY_AUTOLINKING: '1' })
    ],
    [
      'gradle properties',
      () => {
        const home = join(dir, 'gradle-properties');
        mkdirSync(home);
        writeFileSync(
          join(home, 'gradle.properties'),
          'org.gradle.jvmargs=-Xmx4g\n'
        );

        return reusingBaseline({ GRADLE_USER_HOME: home });
      }
    ],
    ['src', () => editedBuild(javascriptFile, appendLine)],
    [
      'package.json scripts',
      () =>
        editedBuild('package.json', contents => {
          const pkg = JSON.parse(contents);
          pkg.scripts.extra = 'echo changed';

          return JSON.stringify(pkg, null, 2);
        })
    ],
    [
      'android',
      () =>
        limited(() => {
          const root = checkout('android');
          mkdirSync(join(root, 'android', 'app'), { recursive: true });
          writeFileSync(
            join(root, 'android', 'settings.gradle'),
            "rootProject.name = 'Liftlog'\n"
          );
          writeFileSync(
            join(root, 'android', 'app', 'build.gradle'),
            'android {}\n'
          );

          return real(root);
        })
    ]
  ];

  for (const [name, run] of cases) {
    const key = Promise.resolve()
      .then(run)
      .then(output => output.key);
    // A failed case fails its own test, not the whole file.
    key.catch(() => {});
    keys.set(name, key);
  }
}

function keyOf(name: string) {
  const key = keys.get(name);

  if (!key) {
    throw new Error(`no build key case named ${name}`);
  }

  return key;
}

beforeAll(async () => {
  dir = realpathSync(mkdtempSync(join(tmpdir(), 'build-key-')));
  template = join(dir, 'checkout');
  gradleHome = join(dir, 'gradle');
  mkdirSync(join(dir, 'bin'), { recursive: true });
  mkdirSync(gradleHome);
  writeFileSync(join(dir, 'bin', 'java'), fakeJava);
  writeFileSync(join(dir, 'fingerprint-hook.cjs'), fingerprintHook);
  writeFileSync(join(dir, 'fingerprint-runs'), '');
  chmodSync(join(dir, 'bin', 'java'), 0o755);

  const files = execFileSync(
    'git',
    [
      'ls-files',
      '-z',
      '--cached',
      '--others',
      '--exclude-standard',
      '--',
      '.gitignore',
      'app.json',
      'assets',
      'fingerprint.config.js',
      'modules',
      'patches',
      'plugins',
      javascriptFile
    ],
    { encoding: 'utf8' }
  )
    .split('\0')
    .filter(Boolean);

  for (const file of files) {
    mkdirSync(dirname(join(template, file)), { recursive: true });

    const stats = lstatSync(file, { throwIfNoEntry: false });

    // Skips a tracked file deleted in the working tree; copies symlinks as links.
    if (stats?.isSymbolicLink()) {
      symlinkSync(readlinkSync(file), join(template, file));
    } else if (stats) {
      copyFileSync(file, join(template, file));
    }
  }

  const {
    dependencies,
    devDependencies: _devDependencies,
    ...manifest
  } = JSON.parse(readFileSync('package.json', 'utf8'));
  // Expo still loads all app config plugins from the linked installation.
  writeFileSync(
    join(template, 'package.json'),
    JSON.stringify({
      ...manifest,
      dependencies: {
        expo: dependencies.expo,
        'react-native': dependencies['react-native']
      }
    })
  );
  symlinkSync(resolve('node_modules'), join(template, 'node_modules'));

  baselineRun = limited(() =>
    real(resolve('.'), { FINGERPRINT_SOURCES: join(dir, 'checkout-sources') })
  );
  const fixtureRun = limited(() =>
    real(template, { FINGERPRINT_SOURCES: join(dir, 'fixture-sources') })
  );
  startCases();
  [baseline, fixtureBaseline] = await Promise.all([baselineRun, fixtureRun]);
});

afterAll(async () => {
  // Lets every started run finish before its checkout is removed.
  await Promise.allSettled(keys.values());
  rmSync(dir, { recursive: true, force: true });
});

jest.setTimeout(120_000);

test('the focused fixture covers the checkout app config, plugins and local modules', () => {
  function nativeSources(name: string) {
    const sources: FingerprintSource[] = JSON.parse(
      readFileSync(join(dir, name), 'utf8')
    );

    return sources.filter(
      ({ filePath, reasons }) =>
        filePath?.startsWith('modules/') ||
        reasons.some(reason =>
          [
            'expoConfig',
            'expoConfigExternalFile',
            'expoConfigPlugins',
            'pluginCopiedNativeFiles'
          ].includes(reason)
        )
    );
  }

  const checkoutSources = nativeSources('checkout-sources');
  expect(checkoutSources).not.toHaveLength(0);
  expect(nativeSources('fixture-sources')).toEqual(checkoutSources);
});

test('build-key prints the key and the hash of each input as JSON', () => {
  expect(Object.keys(baseline)).toEqual(['key', 'inputs']);
  expect(baseline.key).toMatch(/^[0-9a-f]{64}$/);
  expect(Object.keys(baseline.inputs)).toEqual([
    'fingerprint',
    'variant',
    'abi',
    'jdk',
    'gradleProperties',
    'environment'
  ]);

  for (const hash of Object.values(baseline.inputs)) {
    expect(hash).toMatch(/^[0-9a-f]{40,64}$/);
  }
});

test.each(changed.map(([name]) => name))(
  'changing %s changes the key',
  async name => {
    expect(await keyOf(name)).not.toBe(fixtureBaseline.key);
  }
);

test('a different JDK, user Gradle properties or autolinking setting changes the key', async () => {
  expect(await keyOf('jdk')).not.toBe(baseline.key);
  expect(await keyOf('autolinking')).not.toBe(baseline.key);
  expect(await keyOf('gradle properties')).not.toBe(baseline.key);
});

test('changes under src/ or to package.json scripts leave the key unchanged', async () => {
  expect(await keyOf('src')).toBe(fixtureBaseline.key);
  expect(await keyOf('package.json scripts')).toBe(fixtureBaseline.key);
});

test('the checkout, fixture and fingerprint mutations run real fingerprints', async () => {
  await Promise.allSettled(keys.values());

  const runs = readFileSync(join(dir, 'fingerprint-runs'), 'utf8')
    .split('\n')
    .filter(Boolean);

  expect(realRuns).toHaveLength(9);
  expect(runs.sort()).toEqual([...realRuns].sort());
});

test('a generated android/ directory leaves the key unchanged', async () => {
  expect(await keyOf('android')).toBe(fixtureBaseline.key);
});
