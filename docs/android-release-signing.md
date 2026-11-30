# Android release signing

LiftLog production releases use a dedicated JKS outside Git. The committed public certificate identity is:

`SHA-256 9A:9F:C0:51:44:D0:78:56:BF:70:99:FB:E4:8E:02:78:DE:69:32:19:C1:CE:80:34:07:D1:0B:58:D4:77:6E:9B`

The build reads these secret environment variables:

- `LIFTLOG_ANDROID_KEYSTORE_PATH`
- `LIFTLOG_ANDROID_KEY_ALIAS`
- `LIFTLOG_ANDROID_STORE_PASSWORD`
- `LIFTLOG_ANDROID_KEY_PASSWORD`
- `SENTRY_AUTH_TOKEN`

Keep the JKS and real values outside the repository. `.gitignore` rejects JKS and keystore files as a secondary guard. A release task stops before compilation when credentials are missing or the keystore path is not a file. Debug tasks do not require these values.

Run `pnpm run android:release:single-arch`. It performs a clean Android prebuild, builds only `arm64-v8a`, then runs `scripts/verify-android-release.sh`. The verifier compares the APK with `app.json` and `config/android-release.json` for package, version name/code, ABI, signer fingerprint, and permissions. `permissions` in `config/android-release.json` is the release allowlist: the Keep rows of [ADR-0007](adr/0007-set-an-explicit-android-permission-policy.md), including library-merged permissions. Update both together.

## Prepare a release

From a clean `main` branch containing the current `origin/main`, run one of:

```sh
pnpm release:prepare patch
pnpm release:prepare minor
pnpm release:prepare major
```

The command validates the repository, updates `package.json` and `app.json`, increments the Android version code, creates the release preparation commit, and adds the matching `v<version>` tag. It does not push. Publish the commit and tag with the explicit command printed when preparation succeeds.

## Backup readiness

Before distributing the first production-signed APK:

1. Put two encrypted copies in independently recoverable storage controlled by different failure domains.
2. Restore each copy into a separate temporary directory.
3. Run `keytool -list` against each restored copy using secret input, without printing passwords or aliases.
4. Confirm both restored copies report the committed SHA-256 fingerprint above.
5. Delete the temporary restored copies and record the verification date and custodians outside Git.

Losing this key prevents future in-place updates. Do not publish until both recovery tests are recorded.

## Profile a release build

Run the **Profile Android release** workflow in GitHub Actions. The default
`stock` experiment measures three control and instrumented pairs for each of
five inputs. Each sample starts on a fresh Ubuntu 24.04 x64 runner. All
restored samples verify and unpack the same archive of the pnpm store, Gradle
distribution and dependency cache, and Metro transform cache. Each runner
clean-generates the Android project.

The job summary reports end-to-end and Gradle timings, cache transfer costs,
task dependency critical paths, and resource observations. Each sample
artifact contains its input diff, Gradle and GC evidence where instrumented,
and APK verifier output. The workflow verifies the APK using a disposable
certificate and disables Sentry uploads. To compare one setting with stock
under the same instrumentation, choose `metaspace` for a 1 GiB Metaspace cap
or `workers` for half the runner's logical processors.

If the React Native Health Connect pin or its lockfile context changes, refresh the profiling
fixture in `scripts/android-profile/native-input.patch` against a version with
different Android source. The native sample verifies that
`:react-native-health-connect:compileReleaseKotlin` executes.

## Gradle cache reuse

Android publish and the Kotlin preflight run with cold Gradle state. Neither
restores Gradle caches nor enables the Gradle build cache. Reuse stays off
until a candidate meets every adoption gate in [#222](https://github.com/BraveHeart-tex/Liftlog/issues/222),
including no increase in runner occupancy per release once seed jobs are counted.

Measure a candidate with the **Profile Gradle cache reuse** workflow. Dispatch it
on `main` to seed, then push a `gradle-cache-probe-<n>` tag at the same commit
and dispatch it on that tag. The tag is outside the `v*.*.*` release trigger.
The seed jobs save Actions caches only when `github.ref` is `refs/heads/main`.
The probe restores them from the default-branch scope, using a disposable
signing identity with Sentry uploads disabled. It compares cold, dependency-only
and dependency-plus-output samples for identical, JS-only, version and
native-dependency inputs, plus deliberate misses and the Kotlin preflight. Every
sample uses a fresh pnpm store and Metro cache.

The archives allow only these paths under `GRADLE_USER_HOME`, without `*.lock`
files:

- dependencies: `wrapper/dists`, `caches/modules-2` and `caches/8.14.3/transforms`
- task outputs: `caches/build-cache-1`

The archives exclude signing, Sentry and credential state, `gradle.properties`,
init scripts, daemon and journal state, final APKs, the generated Android
project and its configuration cache. Keys combine runner OS and architecture,
JDK, NDK, build-tools and a hash of `pnpm-lock.yaml`, `patches/`, `plugins/` and
`.nvmrc`. The lockfile pins React Native and therefore the Gradle wrapper,
which the transforms path names. `app.json` stays out of the key because every
release bumps its version. Gradle validates restored entries by content, so
Expo config and Gradle script changes rebuild affected tasks rather than reuse
stale outputs. Update the transforms path and the key prefix when the wrapper
version changes.

Restored builds produce APKs equivalent to cold builds. The only payload
difference is `resources.arsc`, which also differs between cold builds.
