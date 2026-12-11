/**
 * Config plugins and release scripts run in Node, not on a device.
 * @jest-environment node
 */
import { compileModsAsync } from 'expo/config-plugins';
import assert from 'node:assert/strict';
import {
  chmodSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const loadModule = createRequire(import.meta.url);
const projectRoot = resolve(process.cwd());
const pluginPath = resolve(
  projectRoot,
  'plugins/with-android-release-signing.js'
);
const notificationsProguardPluginPath = resolve(
  projectRoot,
  'plugins/with-android-notifications-proguard.js'
);
const buildScriptPath = resolve(
  projectRoot,
  'scripts/build-android-release-single-arch.sh'
);
const verifyScriptPath = resolve(
  projectRoot,
  'scripts/verify-android-release.sh'
);
const prepareScriptPath = resolve(
  projectRoot,
  'scripts/prepare-android-release.mjs'
);
const exactAlarmManifestPath = resolve(
  projectRoot,
  'modules/liftlog-exact-alarm/android/src/main/AndroidManifest.xml'
);

const signingEnvironmentVariables = [
  'LIFTLOG_ANDROID_KEYSTORE_PATH',
  'LIFTLOG_ANDROID_KEY_ALIAS',
  'LIFTLOG_ANDROID_STORE_PASSWORD',
  'LIFTLOG_ANDROID_KEY_PASSWORD'
] as const;
const appConfig = loadModule(resolve(projectRoot, 'app.json')) as {
  expo: {
    version: string;
    android: { package: string; versionCode: number };
    plugins: (string | [string, Record<string, unknown>])[];
  };
};
const releaseConfig = loadModule(
  resolve(projectRoot, 'config/android-release.json')
) as { certificateSha256: string; permissions: string[] };

// ADR-0007 Keep rows whose origin reaches the generated manifest (template,
// app.json, config plugins). Library-merged rows appear only in the APK, which
// the release verifier checks against config/android-release.json.
const generatedPermissionAllowlist = [
  'android.permission.INTERNET',
  'android.permission.REQUEST_INSTALL_PACKAGES',
  'android.permission.SCHEDULE_EXACT_ALARM',
  'android.permission.VIBRATE'
];

function requestedPermissions(manifest: string): string[] {
  return [...manifest.matchAll(/<uses-permission(?:-sdk-23)?\b[^>]*>/g)]
    .map(match => match[0])
    .filter(element => !/tools:node="remove"/.test(element))
    .map(element => /android:name="([^"]+)"/.exec(element)?.[1] ?? element)
    .sort();
}

async function runPlugin(projectDirectory: string): Promise<void> {
  const withAndroidReleaseSigning = loadModule(pluginPath) as (
    config: Parameters<typeof compileModsAsync>[0]
  ) => Parameters<typeof compileModsAsync>[0];
  const config = withAndroidReleaseSigning({
    name: 'Liftlog',
    slug: 'liftlog'
  });

  await compileModsAsync(config, {
    projectRoot: projectDirectory,
    platforms: ['android']
  });
}

async function runNotificationsProguardPlugin(
  projectDirectory: string
): Promise<void> {
  const withAndroidNotificationsProguard = loadModule(
    notificationsProguardPluginPath
  ) as (
    config: Parameters<typeof compileModsAsync>[0]
  ) => Parameters<typeof compileModsAsync>[0];
  const config = withAndroidNotificationsProguard({
    name: 'Liftlog',
    slug: 'liftlog'
  });

  await compileModsAsync(config, {
    projectRoot: projectDirectory,
    platforms: ['android']
  });
}

function createAndroidProject(): string {
  const projectDirectory = mkdtempSync(
    join(tmpdir(), 'liftlog-release-plugin-')
  );
  const appDirectory = join(projectDirectory, 'android', 'app');

  mkdirSync(appDirectory, { recursive: true });
  writeFileSync(
    join(appDirectory, 'build.gradle'),
    'android {\n    buildTypes {\n        release {\n            signingConfig signingConfigs.debug\n        }\n    }\n}\n'
  );

  return projectDirectory;
}

function writeExecutable(path: string, contents: string): void {
  writeFileSync(path, `#!/usr/bin/env bash\n${contents}`);
  chmodSync(path, 0o755);
}

function fakeAaptBadging(permissions = releaseConfig.permissions): string {
  return [
    `package: name='${appConfig.expo.android.package}' versionCode='${appConfig.expo.android.versionCode}' versionName='${appConfig.expo.version}'`,
    ...permissions.map(permission => `uses-permission: name='${permission}'`),
    "uses-implied-permission: name='android.permission.READ_EXTERNAL_STORAGE' reason='requested WRITE_EXTERNAL_STORAGE'"
  ]
    .map(line => `echo "${line}"\n`)
    .join('');
}

test('Android release profiling runs without production credentials or publication', () => {
  const workflow = readFileSync(
    join(projectRoot, '.github/workflows/profile-android.yml'),
    'utf8'
  );
  const buildWorkflow = readFileSync(
    join(projectRoot, '.github/workflows/profile-android-build.yml'),
    'utf8'
  );
  const buildScript = readFileSync(
    join(projectRoot, 'scripts/android-profile/build.sh'),
    'utf8'
  );

  for (const source of [workflow, buildWorkflow]) {
    assert.deepEqual(source.match(/^ *permissions:.*$/gm), ['permissions:']);
    assert.deepEqual(source.match(/^ +[\w-]+: +(?:read|write)$/gm), [
      '  contents: read'
    ]);
    assert.doesNotMatch(source, /^ +(?:environment|secrets):/m);
    assert.doesNotMatch(source, /\bsecrets\.|gh release /);
  }

  assert.match(workflow, /^  workflow_dispatch:/m);
  assert.match(buildWorkflow, /bash scripts\/android-profile\/build\.sh/);
  assert.match(buildScript, /keytool -genkeypair/);
  assert.doesNotMatch(buildScript, /gh release /);
});

test('only trusted main CI can save Gradle caches', () => {
  const workflowDirectory = join(projectRoot, '.github/workflows');
  const workflows = readdirSync(workflowDirectory).map(name => ({
    name,
    source: readFileSync(join(workflowDirectory, name), 'utf8')
  }));
  const saveSteps = workflows.flatMap(({ name, source }) =>
    source
      .split(/^ *- (?=name:|uses:)/m)
      .filter(step => /uses: actions\/cache(?:\/save)?@/.test(step))
      .map(step => ({ name, step }))
  );

  // The combined action saves from any ref; tag and PR jobs restore only.
  assert.equal(
    saveSteps.every(({ step }) => /actions\/cache\/save@/.test(step)),
    true
  );
  assert.deepEqual(
    [...new Set(saveSteps.map(({ name }) => name))],
    ['profile-gradle-cache.yml']
  );

  for (const { step } of saveSteps) {
    assert.match(step, /^ *if: .*github\.ref == 'refs\/heads\/main'/m);
  }

  const probe = workflows.find(
    ({ name }) => name === 'profile-gradle-cache.yml'
  )!.source;

  assert.match(probe, /^on:\n {2}workflow_dispatch:\n\n/m);
  assert.doesNotMatch(probe, /^ +[\w-]+: +write$/m);
  assert.doesNotMatch(probe, /^ +(?:environment|secrets):/m);
  assert.doesNotMatch(probe, /\bsecrets\.|gh release /);
});

test('source config declares a positive Android version code', () => {
  const versionCode = appConfig.expo.android.versionCode;

  assert.equal(Number.isInteger(versionCode), true);
  assert.equal((versionCode as number) > 0, true);
});

test('source config declares the rest timer Android notification contract', () => {
  const moduleManifest = readFileSync(exactAlarmManifestPath, 'utf8');

  assert.match(moduleManifest, /android\.permission\.SCHEDULE_EXACT_ALARM/);
  assert.doesNotMatch(moduleManifest, /android\.permission\.USE_EXACT_ALARM/);
  const notificationsPlugin = appConfig.expo.plugins.find(
    plugin => Array.isArray(plugin) && plugin[0] === 'expo-notifications'
  );

  assert.deepEqual(notificationsPlugin, [
    'expo-notifications',
    { sounds: ['./assets/sounds/rest_timer_finished.wav'] }
  ]);
  assert.equal(
    appConfig.expo.plugins.includes(
      './plugins/with-android-notifications-proguard'
    ),
    true
  );
});

test('notifications ProGuard plugin adds the keep rule idempotently', async () => {
  const projectDirectory = createAndroidProject();
  const proguardPath = join(
    projectDirectory,
    'android',
    'app',
    'proguard-rules.pro'
  );

  writeFileSync(proguardPath, '# Existing rules\n');

  try {
    await runNotificationsProguardPlugin(projectDirectory);
    await runNotificationsProguardPlugin(projectDirectory);

    const proguardRules = readFileSync(proguardPath, 'utf8');

    assert.equal(
      proguardRules.match(
        /-keep class expo\.modules\.notifications\.\*\* \{ \*; \}/g
      )?.length,
      1
    );
    assert.match(proguardRules, /# Existing rules/);
  } finally {
    rmSync(projectDirectory, { recursive: true, force: true });
  }
});

test('release signing plugin generates an idempotent secret-free Gradle contract', async () => {
  const projectDirectory = createAndroidProject();
  const secretSentinel = 'must-not-be-written-to-generated-files';
  const previousEnvironment = Object.fromEntries(
    signingEnvironmentVariables.map(name => [name, process.env[name]])
  );

  for (const name of signingEnvironmentVariables) {
    process.env[name] = secretSentinel;
  }

  try {
    await runPlugin(projectDirectory);
    await runPlugin(projectDirectory);

    const buildGradle = readFileSync(
      join(projectDirectory, 'android', 'app', 'build.gradle'),
      'utf8'
    );
    const signingGradle = readFileSync(
      join(
        projectDirectory,
        'android',
        'app',
        'liftlog-release-signing.gradle'
      ),
      'utf8'
    );

    assert.equal(
      buildGradle.match(/apply from: .*liftlog-release-signing\.gradle/g)
        ?.length,
      1
    );
    assert.match(signingGradle, /gradle\.taskGraph\.whenReady/);
    assert.match(
      signingGradle,
      /signingConfig = liftlogReleaseSigningConfigured/
    );
    assert.match(signingGradle, /throw new GradleException/);

    for (const name of signingEnvironmentVariables) {
      assert.match(signingGradle, new RegExp(name));
    }

    assert.doesNotMatch(buildGradle, new RegExp(secretSentinel));
    assert.doesNotMatch(signingGradle, new RegExp(secretSentinel));
  } finally {
    for (const name of signingEnvironmentVariables) {
      const previousValue = previousEnvironment[name];

      if (previousValue === undefined) {
        delete process.env[name];
      } else {
        process.env[name] = previousValue;
      }
    }

    rmSync(projectDirectory, { recursive: true, force: true });
  }
});

test('clean Expo SDK 54 prebuild generates release signing configuration', () => {
  const projectDirectory = mkdtempSync(
    join(tmpdir(), 'liftlog-clean-prebuild-')
  );

  writeFileSync(
    join(projectDirectory, 'package.json'),
    JSON.stringify({
      name: 'liftlog-release-plugin-fixture',
      version: '1.0.0',
      private: true,
      dependencies: {
        expo: '~54.0.36',
        react: '19.1.0',
        'react-native': '0.81.5'
      }
    })
  );
  writeFileSync(
    join(projectDirectory, 'app.json'),
    JSON.stringify({
      expo: {
        name: 'Liftlog',
        slug: 'liftlog',
        version: appConfig.expo.version,
        android: {
          package: appConfig.expo.android.package,
          versionCode: appConfig.expo.android.versionCode
        },
        plugins: [notificationsProguardPluginPath, pluginPath]
      }
    })
  );
  symlinkSync(
    resolve(projectRoot, 'node_modules'),
    join(projectDirectory, 'node_modules'),
    'dir'
  );

  const result = spawnSync(
    resolve(projectRoot, 'node_modules/.bin/expo'),
    ['prebuild', '--clean', '--platform', 'android', '--no-install'],
    {
      cwd: projectDirectory,
      env: { ...process.env, CI: 'true', EXPO_NO_GIT_STATUS: '1' },
      encoding: 'utf8'
    }
  );

  try {
    assert.equal(result.status, 0, result.stderr);
    assert.match(
      readFileSync(
        join(projectDirectory, 'android', 'app', 'build.gradle'),
        'utf8'
      ),
      /apply from: file\("liftlog-release-signing\.gradle"\)/
    );
    assert.match(
      readFileSync(
        join(
          projectDirectory,
          'android',
          'app',
          'liftlog-release-signing.gradle'
        ),
        'utf8'
      ),
      /gradle\.taskGraph\.whenReady/
    );
    assert.match(
      readFileSync(
        join(projectDirectory, 'android', 'app', 'proguard-rules.pro'),
        'utf8'
      ),
      /-keep class expo\.modules\.notifications\.\*\* \{ \*; \}/
    );
  } finally {
    rmSync(projectDirectory, { recursive: true, force: true });
  }
}, 60_000);

test('generated Android manifest requests only the permission policy allowlist', () => {
  const projectDirectory = mkdtempSync(
    join(tmpdir(), 'liftlog-generated-permissions-')
  );

  for (const entry of ['app.json', 'package.json', 'assets', 'plugins']) {
    cpSync(resolve(projectRoot, entry), join(projectDirectory, entry), {
      recursive: true
    });
  }

  symlinkSync(
    resolve(projectRoot, 'node_modules'),
    join(projectDirectory, 'node_modules'),
    'dir'
  );

  const result = spawnSync(
    resolve(projectRoot, 'node_modules/.bin/expo'),
    ['prebuild', '--clean', '--platform', 'android', '--no-install'],
    {
      cwd: projectDirectory,
      env: { ...process.env, CI: 'true', EXPO_NO_GIT_STATUS: '1' },
      encoding: 'utf8'
    }
  );

  try {
    assert.equal(result.status, 0, result.stderr);
    const permissions = requestedPermissions(
      readFileSync(
        join(
          projectDirectory,
          'android',
          'app',
          'src',
          'main',
          'AndroidManifest.xml'
        ),
        'utf8'
      )
    );
    const unexpected = permissions.filter(
      permission => !generatedPermissionAllowlist.includes(permission)
    );
    const missing = generatedPermissionAllowlist.filter(
      permission => !permissions.includes(permission)
    );

    assert.deepEqual(
      { unexpected, missing },
      { unexpected: [], missing: [] },
      `Generated manifest permissions differ from ADR-0007. Unexpected: ${unexpected.join(', ') || 'none'}. Missing: ${missing.join(', ') || 'none'}.`
    );
  } finally {
    rmSync(projectDirectory, { recursive: true, force: true });
  }
}, 60_000);

test('release command does not invoke desktop UI in CI', () => {
  const temporaryDirectory = mkdtempSync(
    join(tmpdir(), 'liftlog-headless-release-')
  );
  const binaryDirectory = join(temporaryDirectory, 'bin');
  const desktopUiMarker = join(temporaryDirectory, 'desktop-ui-called');
  const osascriptPath = join(binaryDirectory, 'osascript');
  const environment = { ...process.env };

  mkdirSync(binaryDirectory);
  writeFileSync(
    osascriptPath,
    `#!/usr/bin/env bash\ntouch '${desktopUiMarker}'\n`
  );
  chmodSync(osascriptPath, 0o755);

  for (const name of signingEnvironmentVariables) {
    delete environment[name];
  }

  const result = spawnSync(buildScriptPath, {
    cwd: projectRoot,
    env: {
      ...environment,
      CI: 'true',
      PATH: `${binaryDirectory}:${environment.PATH ?? ''}`
    },
    encoding: 'utf8'
  });

  try {
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /LIFTLOG_ANDROID_KEYSTORE_PATH is not set/);
    assert.throws(() => readFileSync(desktopUiMarker));
  } finally {
    rmSync(temporaryDirectory, { recursive: true, force: true });
  }
});

test('release command fails before prebuild without signing credentials', () => {
  const environment: NodeJS.ProcessEnv = { ...process.env };

  for (const name of signingEnvironmentVariables) {
    delete environment[name];
  }

  const result = spawnSync(buildScriptPath, {
    cwd: projectRoot,
    env: { ...environment, CI: 'true' },
    encoding: 'utf8'
  });

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /LIFTLOG_ANDROID_KEYSTORE_PATH is not set/);
});

// Catches the release build requiring a credential beyond release signing again,
// such as a crash-reporting upload token.
test('release command needs only signing credentials from the environment', () => {
  const temporaryDirectory = mkdtempSync(
    join(tmpdir(), 'liftlog-release-credentials-')
  );
  const keystorePath = join(temporaryDirectory, 'release.jks');

  writeFileSync(keystorePath, '');

  // The unsupported architecture stops the script after every credential check
  // and before prebuild.
  const result = spawnSync(buildScriptPath, ['x86_64'], {
    cwd: projectRoot,
    env: {
      PATH: process.env.PATH ?? '',
      HOME: process.env.HOME ?? '',
      CI: 'true',
      NODE_ENV: 'test',
      LIFTLOG_ANDROID_KEYSTORE_PATH: keystorePath,
      LIFTLOG_ANDROID_KEY_ALIAS: 'release',
      LIFTLOG_ANDROID_STORE_PASSWORD: 'store-password',
      LIFTLOG_ANDROID_KEY_PASSWORD: 'key-password'
    },
    encoding: 'utf8'
  });

  try {
    assert.notEqual(result.status, 0);
    assert.equal(
      result.stderr.trim(),
      'LiftLog release APKs support only arm64-v8a'
    );
  } finally {
    rmSync(temporaryDirectory, { recursive: true, force: true });
  }
});

// Catches the release workflow passing a secret beyond signing to the build step.
test('release workflow passes the build only signing secrets', () => {
  const workflow = readFileSync(
    join(projectRoot, '.github/workflows/release-android.yml'),
    'utf8'
  );
  const buildStep = workflow
    .split(/^ *- (?=name:|uses:)/m)
    .find(step => step.startsWith('name: Build, verify, stage, and publish'));

  assert.ok(buildStep);
  assert.deepEqual(buildStep.match(/^ {10}[A-Z_]+(?=:)/gm), [
    '          GH_TOKEN',
    '          LIFTLOG_ANDROID_KEY_ALIAS',
    '          LIFTLOG_ANDROID_STORE_PASSWORD',
    '          LIFTLOG_ANDROID_KEY_PASSWORD'
  ]);
});

test('APK verifier accepts current and legacy apksigner certificate output', () => {
  const temporaryDirectory = mkdtempSync(
    join(tmpdir(), 'liftlog-release-verifier-')
  );
  const apkPath = join(temporaryDirectory, 'app-release.apk');
  const aaptPath = join(temporaryDirectory, 'aapt');
  const apksignerPath = join(temporaryDirectory, 'apksigner');
  const unzipPath = join(temporaryDirectory, 'unzip');

  writeFileSync(apkPath, 'controlled test artifact');
  writeExecutable(aaptPath, fakeAaptBadging());
  writeExecutable(unzipPath, "echo 'lib/arm64-v8a/libliftlog.so'\n");

  const runVerifier = () =>
    spawnSync(verifyScriptPath, [apkPath], {
      cwd: projectRoot,
      env: {
        ...process.env,
        AAPT_BIN: aaptPath,
        APKSIGNER_BIN: apksignerPath,
        UNZIP_BIN: unzipPath
      },
      encoding: 'utf8'
    });

  const certificate = releaseConfig.certificateSha256
    .replaceAll(':', '')
    .toLowerCase();
  const signerPrefixes = ['V2 Signer:', 'Signer #1'];
  const validResults = signerPrefixes.map(prefix => {
    writeExecutable(
      apksignerPath,
      `echo '${prefix} certificate SHA-256 digest: ${certificate}'\n`
    );

    return runVerifier();
  });

  writeExecutable(
    apksignerPath,
    "echo 'Signer #1 certificate SHA-256 digest: ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff'\n"
  );

  const wrongSignerResult = runVerifier();

  try {
    for (const validResult of validResults) {
      assert.equal(validResult.status, 0, validResult.stderr);
      assert.match(validResult.stdout, /Verified production release APK/);
    }

    assert.notEqual(wrongSignerResult.status, 0);
    assert.match(wrongSignerResult.stderr, /certificate SHA-256/);
  } finally {
    rmSync(temporaryDirectory, { recursive: true, force: true });
  }
});

test('APK verifier uses the configured Android build-tools version', () => {
  const temporaryDirectory = mkdtempSync(
    join(tmpdir(), 'liftlog-pinned-build-tools-')
  );
  const apkPath = join(temporaryDirectory, 'app-release.apk');
  const sdkPath = join(temporaryDirectory, 'android-sdk');
  const pinnedToolsPath = join(sdkPath, 'build-tools', '36.0.0');
  const newerToolsPath = join(sdkPath, 'build-tools', '37.0.0');
  const unzipPath = join(temporaryDirectory, 'unzip');

  mkdirSync(pinnedToolsPath, { recursive: true });
  mkdirSync(newerToolsPath, { recursive: true });
  writeFileSync(apkPath, 'controlled test artifact');
  writeExecutable(join(pinnedToolsPath, 'aapt'), fakeAaptBadging());
  writeExecutable(
    join(pinnedToolsPath, 'apksigner'),
    `echo 'Signer #1 certificate SHA-256 digest: ${releaseConfig.certificateSha256.replaceAll(':', '').toLowerCase()}'\n`
  );
  writeExecutable(join(newerToolsPath, 'aapt'), 'exit 1\n');
  writeExecutable(join(newerToolsPath, 'apksigner'), 'exit 1\n');
  writeExecutable(unzipPath, "echo 'lib/arm64-v8a/libliftlog.so'\n");

  const result = spawnSync(verifyScriptPath, [apkPath], {
    cwd: projectRoot,
    env: {
      ...process.env,
      AAPT_BIN: '',
      APKSIGNER_BIN: '',
      ANDROID_HOME: sdkPath,
      ANDROID_SDK_ROOT: '',
      ANDROID_BUILD_TOOLS_VERSION: '36.0.0',
      UNZIP_BIN: unzipPath
    },
    encoding: 'utf8'
  });

  try {
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Verified production release APK/);
  } finally {
    rmSync(temporaryDirectory, { recursive: true, force: true });
  }
});

test('APK verifier fails when APK permissions differ from the release allowlist', () => {
  const temporaryDirectory = mkdtempSync(
    join(tmpdir(), 'liftlog-release-permissions-')
  );
  const apkPath = join(temporaryDirectory, 'app-release.apk');
  const aaptPath = join(temporaryDirectory, 'aapt');
  const apksignerPath = join(temporaryDirectory, 'apksigner');
  const unzipPath = join(temporaryDirectory, 'unzip');

  writeFileSync(apkPath, 'controlled test artifact');
  writeExecutable(
    apksignerPath,
    `echo 'Signer #1 certificate SHA-256 digest: ${releaseConfig.certificateSha256.replaceAll(':', '').toLowerCase()}'\n`
  );
  writeExecutable(unzipPath, "echo 'lib/arm64-v8a/libliftlog.so'\n");

  const runVerifier = (permissions: string[]) => {
    writeExecutable(aaptPath, fakeAaptBadging(permissions));

    return spawnSync(verifyScriptPath, [apkPath], {
      cwd: projectRoot,
      env: {
        ...process.env,
        AAPT_BIN: aaptPath,
        APKSIGNER_BIN: apksignerPath,
        UNZIP_BIN: unzipPath
      },
      encoding: 'utf8'
    });
  };

  const matchingResult = runVerifier([...releaseConfig.permissions].reverse());
  const unexpectedResult = runVerifier([
    ...releaseConfig.permissions,
    'android.permission.RECORD_AUDIO'
  ]);
  const missingResult = runVerifier(
    releaseConfig.permissions.filter(
      permission => permission !== 'android.permission.INTERNET'
    )
  );

  try {
    assert.equal(matchingResult.status, 0, matchingResult.stderr);
    assert.match(matchingResult.stdout, /Verified production release APK/);

    assert.notEqual(unexpectedResult.status, 0);
    assert.match(
      unexpectedResult.stderr,
      /Unexpected: android\.permission\.RECORD_AUDIO\. Missing: none\./
    );

    assert.notEqual(missingResult.status, 0);
    assert.match(
      missingResult.stderr,
      /Unexpected: none\. Missing: android\.permission\.INTERNET\./
    );
  } finally {
    rmSync(temporaryDirectory, { recursive: true, force: true });
  }
});

test('release manifest accepts current apksigner certificate output', () => {
  const temporaryDirectory = mkdtempSync(
    join(tmpdir(), 'liftlog-release-manifest-')
  );
  const apkPath = join(temporaryDirectory, 'app-release.apk');
  const manifestPath = join(temporaryDirectory, 'update.json');
  const aaptPath = join(temporaryDirectory, 'aapt');
  const apksignerPath = join(temporaryDirectory, 'apksigner');
  const unzipPath = join(temporaryDirectory, 'unzip');

  writeFileSync(apkPath, 'controlled test artifact');
  writeExecutable(
    aaptPath,
    `echo "package: name='${appConfig.expo.android.package}' versionCode='${appConfig.expo.android.versionCode}' versionName='${appConfig.expo.version}'"\n`
  );
  writeExecutable(
    apksignerPath,
    `echo 'V2 Signer: certificate SHA-256 digest: ${releaseConfig.certificateSha256.replaceAll(':', '').toLowerCase()}'\n`
  );
  writeExecutable(unzipPath, "echo 'lib/arm64-v8a/libliftlog.so'\n");

  const result = spawnSync(
    process.execPath,
    [prepareScriptPath, 'manifest', apkPath, manifestPath],
    {
      cwd: projectRoot,
      env: {
        ...process.env,
        AAPT_BIN: aaptPath,
        APKSIGNER_BIN: apksignerPath,
        UNZIP_BIN: unzipPath
      },
      encoding: 'utf8'
    }
  );

  try {
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(JSON.parse(readFileSync(manifestPath, 'utf8')), {
      schemaVersion: 1,
      versionName: appConfig.expo.version,
      versionCode: appConfig.expo.android.versionCode,
      apkFilename: 'app-release.apk',
      sha256:
        'a9d5381677239ab5247bcbb781c573b005b2e65b853d1dcf503ef8d5046d62a0',
      sizeBytes: 24
    });
  } finally {
    rmSync(temporaryDirectory, { recursive: true, force: true });
  }
});
