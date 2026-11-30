#!/usr/bin/env bash
set -euo pipefail

profile_scripts="$(pwd)/scripts/android-profile"
timings="$PROFILE_DIR/timing.txt"

time_phase() {
  local phase="$1" start
  shift
  start=$(date +%s%3N)
  "$@" || return "$?"
  echo "${phase}_ms $(( $(date +%s%3N) - start ))" >> "$timings"
}

case "$SCENARIO" in
  cold|seed|restored|identical) ;;
  js)
    grep -q 'tracesSampleRate: 1,' src/app/_layout.tsx
    sed -i 's/tracesSampleRate: 1,/tracesSampleRate: 0.9,/' src/app/_layout.tsx
    ;;
  version)
    node --input-type=module <<'JS'
import { readFileSync, writeFileSync } from 'node:fs';
const app = JSON.parse(readFileSync('app.json'));
const pkg = JSON.parse(readFileSync('package.json'));
const [major, minor, patch] = app.expo.version.split('.');
pkg.version = app.expo.version = `${major}.${minor}.${Number(patch) + 1}`;
app.expo.android.versionCode += 1;
writeFileSync('app.json', JSON.stringify(app, null, 2) + '\n');
writeFileSync('package.json', JSON.stringify(pkg, null, 2) + '\n');
JS
    ;;
  native) git apply "$profile_scripts/native-input.patch" ;;
  *) echo "Unknown scenario: $SCENARIO" >&2; exit 1 ;;
esac
git diff --binary > "$PROFILE_DIR/source.diff"
input_hashes=$(sha256sum app.json package.json pnpm-lock.yaml)

time_phase install pnpm install --frozen-lockfile --store-dir "$STORES/pnpm"
node -e '
  for (const name of ["expo", "react-native", "react-native-health-connect", "@sentry/react-native"]) {
    console.log(name, require(`${name}/package.json`).version);
  }
' > "$PROFILE_DIR/js-tools.txt"

identity=$(mktemp -d)
trap 'rm -rf -- "$identity"' EXIT
mkdir "$identity"/{config,scripts}
export LIFTLOG_ANDROID_KEYSTORE_PATH="$identity/profile.p12"
export LIFTLOG_ANDROID_KEY_ALIAS=profile
export LIFTLOG_ANDROID_STORE_PASSWORD=disposable
export LIFTLOG_ANDROID_KEY_PASSWORD="$LIFTLOG_ANDROID_STORE_PASSWORD"
time_phase keygen keytool -genkeypair -keyalg RSA -keysize 2048 -validity 7   -dname 'CN=LiftLog Android build profile' -storetype PKCS12   -keystore "$LIFTLOG_ANDROID_KEYSTORE_PATH" -alias "$LIFTLOG_ANDROID_KEY_ALIAS"   -storepass "$LIFTLOG_ANDROID_STORE_PASSWORD"
keytool -exportcert -keystore "$LIFTLOG_ANDROID_KEYSTORE_PATH"   -alias "$LIFTLOG_ANDROID_KEY_ALIAS" -storepass "$LIFTLOG_ANDROID_STORE_PASSWORD"   -file "$identity/certificate.der"
certificate=$(sha256sum "$identity/certificate.der" | cut -d ' ' -f1)
# Run the production inspection contract in an isolated copy with the disposable
# certificate as the trust anchor. The repo's release configuration stays intact.
node - "$certificate" "$identity/config/android-release.json" <<'JS'
const { writeFileSync } = require('node:fs');
const config = require('./config/android-release.json');
const [, , digest, output] = process.argv;
if (config.certificateSha256.replaceAll(':', '').toLowerCase() === digest) {
  throw new Error('Profiling requires a disposable signing identity');
}
writeFileSync(output, JSON.stringify({ ...config, certificateSha256: digest }));
JS
cp app.json "$identity/app.json"
cp scripts/verify-android-release.sh scripts/prepare-android-release.mjs "$identity/scripts/"

export NODE_ENV=production LIFTLOG_ANDROID_RELEASE_BUILD=1
time_phase prebuild node_modules/.bin/expo prebuild --clean --platform android --no-install
test "$input_hashes" = "$(sha256sum app.json package.json pnpm-lock.yaml)"

cd android
gradle_args=(
  :app:assembleRelease --console=plain
  -PreactNativeArchitectures=arm64-v8a
  -Pandroid.enableMinifyInReleaseBuilds=true
  -Pandroid.enableShrinkResourcesInReleaseBuilds=true
)
jvm_args=$(sed -n 's/^org\.gradle\.jvmargs=//p' gradle.properties)
test -n "$jvm_args"
case "$MODE" in
  control) gradle_command=(./gradlew) ;;
  profile|metaspace|workers)
    if [[ "$MODE" == metaspace ]]; then
      [[ "$jvm_args" =~ -XX:MaxMetaspaceSize=[^[:space:]]+ ]]
      jvm_args=${jvm_args/"${BASH_REMATCH[0]}"/-XX:MaxMetaspaceSize=1g}
    fi
    if [[ "$MODE" == workers ]]; then
      # Keep half the stock default (available logical processors).
      gradle_args+=("--max-workers=$(( $(nproc) > 1 ? $(nproc) / 2 : 1 ))")
    fi
    gradle_args+=(
      --profile --init-script "$profile_scripts/events.gradle"
      "-Dorg.gradle.jvmargs=$jvm_args -Xlog:gc*:file=$PROFILE_DIR/gc-%p.log:uptime,level,tags"
    )
    gradle_command=(python3 "$profile_scripts/resources.py" ./gradlew)
    ;;
  *) echo "Unknown mode: $MODE" >&2; exit 1 ;;
esac
if [[ "${GRADLE_BUILD_CACHE:-false}" == true ]]; then
  gradle_args+=(--build-cache)
fi
dependency_files() {
  local files="$GRADLE_USER_HOME/caches/modules-2/files-2.1"
  if [[ -d "$files" ]]; then find "$files" -type f | wc -l; else echo 0; fi
}
dependencies_before=$(dependency_files)

{
  printf 'source=%s\nscenario=%s\npair=%s\nmode=%s\n' "$(git rev-parse HEAD)" "$SCENARIO" "$PAIR" "$MODE"
  printf 'image=%s %s\narchitecture=%s\ncpus=%s\n' "$ImageOS" "$ImageVersion" "$(uname -m)" "$(nproc)"
  printf 'seed=%s\n' "$([[ "$SCENARIO" == cold || "$SCENARIO" == seed ]] || echo "$SEED_DIGEST")"
  printf 'node=%s\npnpm=%s\n' "$(node --version)" "$(pnpm --version)"
  printf 'build-tools=%s\nndk=%s\ncompile-sdk=36\n' "$ANDROID_BUILD_TOOLS_VERSION" "$ANDROID_NDK_VERSION"
  printf 'java=%s\n' "$(java --version | head -1)"
  printf 'gradle=%s\n' "$(sed -n 's/^distributionUrl=.*\/gradle-\(.*\)-bin.zip/\1/p' gradle/wrapper/gradle-wrapper.properties)"
  printf 'jvm=%s\n' "$jvm_args"
  printf 'gradle_argument=%s\n' "${gradle_args[@]}"
  printf '%s\n' "$input_hashes"
  cat "$PROFILE_DIR/js-tools.txt"
} > "$PROFILE_DIR/inputs.txt"

set +e
time_phase gradle "${gradle_command[@]}" "${gradle_args[@]}" 2>&1 | tee "$PROFILE_DIR/gradle.log"
gradle_status=${PIPESTATUS[0]}
set -e
if [[ -d build/reports/profile ]]; then
  cp -R build/reports/profile "$PROFILE_DIR/gradle-profile"
fi
shopt -s nullglob
for daemon_log in "$GRADLE_USER_HOME"/daemon/*/daemon-*.out.log; do
  cp "$daemon_log" "$PROFILE_DIR/"
done
test "$gradle_status" -eq 0
echo "dependency_downloads $(( $(dependency_files) - dependencies_before ))" >> "$timings"
if [[ "$SCENARIO" == native ]]; then
  grep -x '> Task :react-native-health-connect:compileReleaseKotlin' "$PROFILE_DIR/gradle.log"
fi
apk="$PWD/app/build/outputs/apk/release/app-release.apk"
time_phase verify bash "$identity/scripts/verify-android-release.sh" "$apk" |
  sed 's/^Verified production release APK$/Verified release APK with disposable signing identity/' |
  tee "$PROFILE_DIR/verify.txt"
echo "certificate=$certificate" >> "$PROFILE_DIR/verify.txt"
# Check a local update manifest against the APK it describes.
node "$identity/scripts/prepare-android-release.mjs" manifest "$apk" "$PROFILE_DIR/update.json"
test "$(jq -r .sha256 "$PROFILE_DIR/update.json")" = "$(sha256sum "$apk" | cut -d ' ' -f1)"
test "$(jq -r .sizeBytes "$PROFILE_DIR/update.json")" = "$(stat -c %s "$apk")"
# Payload entries without the signature block, for cold/restored comparison.
python3 - "$apk" > "$PROFILE_DIR/apk-entries.txt" <<'PY'
import sys, zipfile
for entry in zipfile.ZipFile(sys.argv[1]).infolist():
    if not entry.filename.startswith('META-INF/'):
        print(f'{entry.CRC:08x} {entry.file_size} {entry.filename}')
PY
echo "end_to_end_ms $(( $(date +%s%3N) - START_MS ))" >> "$timings"
