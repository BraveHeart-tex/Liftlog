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
