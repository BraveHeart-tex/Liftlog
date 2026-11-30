#!/usr/bin/env bash
# Kotlin preflight sample: the reusable Kotlin test job with profiling timers.
set -euo pipefail

timings="$PROFILE_DIR/timing.txt"

time_phase() {
  local phase="$1" start
  shift
  start=$(date +%s%3N)
  "$@" || return "$?"
  echo "${phase}_ms $(( $(date +%s%3N) - start ))" >> "$timings"
}

time_phase install pnpm install --frozen-lockfile --store-dir "$STORES/pnpm"
time_phase prebuild node_modules/.bin/expo prebuild --platform android --no-install

cd android
gradle_args=(
  :liftlog-updater:testDebugUnitTest :liftlog-exact-alarm:testDebugUnitTest
  --console=plain
)
if [[ "${GRADLE_BUILD_CACHE:-false}" == true ]]; then
  gradle_args+=(--build-cache)
fi
dependency_files() {
  local files="$GRADLE_USER_HOME/caches/modules-2/files-2.1"
  if [[ -d "$files" ]]; then find "$files" -type f | wc -l; else echo 0; fi
}
dependencies_before=$(dependency_files)
printf 'source=%s\nscenario=%s\npair=%s\nimage=%s %s\n' \
  "$(git rev-parse HEAD)" "$SCENARIO" "$PAIR" "$ImageOS" "$ImageVersion" > "$PROFILE_DIR/inputs.txt"
printf 'gradle_argument=%s\n' "${gradle_args[@]}" >> "$PROFILE_DIR/inputs.txt"

set +e
time_phase gradle ./gradlew "${gradle_args[@]}" 2>&1 | tee "$PROFILE_DIR/gradle.log"
gradle_status=${PIPESTATUS[0]}
set -e
test "$gradle_status" -eq 0
echo "dependency_downloads $(( $(dependency_files) - dependencies_before ))" >> "$timings"
echo "end_to_end_ms $(( $(date +%s%3N) - START_MS ))" >> "$timings"
