# Verification

How to prove a change and record that proof. The required commands live in
[AGENTS.md validation](../AGENTS.md#validation); this doc decides which proof each
acceptance criterion needs.

## When a test is required

Add a test when it catches a credible regression, not one per acceptance criterion.

- **A test is required for:**
  - a bug fix, at the lowest level that fails without the fix
  - new logic: set and volume calculations, personal records, dates, durations,
    rest timer deadlines, parsing, import and export
  - a new persisted state change or recovery path (workouts, drafts, backups,
    update attempts)
  - a schema change or migration: real-SQLite cases for the risks it introduces,
    such as existing rows, backfills and conflicts
  - new native module behavior that a module JVM unit test can reach
- **No new test for:**
  - copy, styling or layout
  - a pure move or rename with no behavior change
  - behavior an existing test already proves; the evidence cites that test instead

Each test names the regression it catches. A shared primitive is tested once; each
feature that uses it proves its wiring with one case.

Every acceptance criterion names its evidence: an existing test, a new test where one
is required, or a [device check](#device-checks). Test-first applies only where a test
is required.

## Cheapest proof

Prove each behavior that needs a test at the cheapest level that can prove it.

- **Unit tests** (`tests/{components,db,features,lib}`, Jest app project with Jest
  globals, `pnpm run test`) prove logic, stores and feature services; component tests
  there render a component with React Native Testing Library and query by visible text
  and accessibility role, never by style.
- **Native configuration tests** (`tests/native`, Jest native project,
  `pnpm run test:native`) prove config plugins, release signing and the Android
  release build and verification scripts in Node.
- **Tooling tests** (`tests/tooling`, Jest tooling project, `pnpm run test:tooling`)
  prove the GitHub ticket scripts against a fake `gh`.
- **Database integration tests** (`*.db.test.ts`: schema and migrations in `tests/db`,
  repositories beside their feature's tests) prove them against real SQLite through
  `tests/support`, never a faked Drizzle query chain. Each file registers
  `afterEach(closeTestDatabases)`; factories use fixed IDs and timestamps.
- **Native module tests** (`modules/<module>/android/src/test`, Gradle JVM unit tests,
  `pnpm run test:kotlin` after `expo prebuild --platform android`) prove Kotlin logic
  that does not need a device.
- **[Device checks](#device-checks)** prove what only a running app shows: rendering,
  gestures, sheets, keyboard behavior, installer and OS integration. Rest timer
  notifications are unstable and slow on the harness, so their routing rests on
  [`rest-timer-notification-policy.test.ts`](../tests/features/rest-timer/rest-timer-notification-policy.test.ts)
  or a code reference to the destination route, never a device check.

A purely visual change gets a device check with no test.

CI runs the unit tests on every pull request and push to main, and the native,
tooling and native module tests only when their inputs change, through the `paths`
filters in `.github/workflows/ci-native.yml`, `ci-tooling.yml` and `ci-kotlin.yml`. A
file one of those tests depends on joins its filter. All four run in the reusable
`.github/workflows/test.yml`, which the release preflight calls; the native module job
generates `android/` with a fresh prebuild, never a committed or cached one.

The quality job runs `node scripts/doc-links.mjs` on every pull request and push to
main. It checks relative links and heading anchors across tracked Markdown. Markdown
paths are excluded from the tooling tests workflow filter.

## Writing tests

Conventions for the levels above; read this and the nearest example before writing one.

- **Path and suffix:** a test mirrors its source path under `tests/`
  (`src/features/backup/backup.repository.ts` →
  `tests/features/backup/backup.repository.db.test.ts`). Unit tests end in `.test.ts`,
  component tests in `.test.tsx`, database integration tests in `.db.test.ts`; native
  and tooling tests are `tests/native/*.test.ts` and `tests/tooling/*.test.ts`.
  `tests/compat/<project>` holds library contract tests that no real test covers; each
  names the upgrade it catches.
- **Support helpers:** `tests/support/db.ts` opens migrated real-SQLite databases
  (`createMigratedTestDatabase`, `closeTestDatabases`), `tests/support/factories.ts`
  builds rows with fixed IDs and timestamps, and `tests/support/sqlite-adapter.ts`
  backs them with `node:sqlite`.
- **Mocking:** pass fakes through a module's dependency parameters (a `harness()`
  builder in the test file) when it takes them. Otherwise mock a module with
  `jest.doMock` before a dynamic `import()`; shared native module mocks live in
  `tests/mocks` and load through `moduleNameMapper` in `jest.config.js`. Never fake a
  Drizzle query chain.
- **Assertions:** new or substantially rewritten tests use Jest `expect` and React
  Native Testing Library matchers; migrated tests keep `node:assert/strict` until
  rewritten for another reason.
- **Performance contracts:** assert statement counts, recorded statements or generated
  SQL only in a test named `performance contract: <guarantee>`; otherwise assert
  returned values and stored rows. The test adapter rejects statements over 999
  variables, so a chunked write is proven by a row count over that limit.
- **Time zone:** the app project pins `America/New_York`, which observes daylight
  saving, through `tests/support/time-zone.global-setup.js`. Date tests build
  instants with `Date.UTC` and fix "now" with `jest.useFakeTimers({ now })`.
- **Commands:** `pnpm run test <path>` or `pnpm run test -t <name>` (app project),
  `pnpm run test:native`, `pnpm run test:tooling`, `pnpm run test:kotlin`.
- **Changed-file selection:** `pnpm run validate:changed` runs changed tests directly,
  uses Jest's dependency graph for source changes, and maps inputs read or executed
  by path, such as CSS and release scripts. Shared configuration and ambiguous
  inputs trigger full runs in affected projects, including when removed or renamed.
  Use `--full` to run each applicable Jest project in full.
- **Validation after rebasing:** The ship command can reuse validation when
  the issue patch is unchanged and upstream changed only `README.md` outside
  the issue paths. Rerun validation on the new base for any other upstream
  change.
- **Pushes to main:** [CI](../.github/workflows/ci.yml) runs the full app Jest suite
  on every push to `main`. The [native](../.github/workflows/ci-native.yml) and
  [tooling](../.github/workflows/ci-tooling.yml) workflows run their full Jest suites
  when their respective push path filters match.
- **Examples:** unit
  [`superset.utils.test.ts`](../tests/features/workouts/shared/superset.utils.test.ts),
  real-SQLite
  [`backup.repository.db.test.ts`](../tests/features/backup/backup.repository.db.test.ts),
  harness
  [`rest-timer-coordinator.test.ts`](../tests/features/rest-timer/rest-timer-coordinator.test.ts),
  component
  [`set-form.test.tsx`](../tests/features/workouts/set-entry/components/set-form/set-form.test.tsx).

## Device checks

Run the app on the harness emulator with the [recipe](#recipe), reaching the device
only through its `pnpm run device:stack` commands. A device check names the screen,
the steps and what must be visible, and its evidence is a reviewed screenshot or a
short written observation. Native changes need a fresh native build before the check.
When a change adds or moves an action, the evidence names the visible cue on the screen
that leads to it.

A check that needs real hardware, a release build, store or installer behavior, or
account access the agent cannot reach is a `ready-for-human` item: it gets its own
issue assigned to the maintainer, or is listed as an outstanding device check in the
evidence.

### Recipe

Reach screens by deep link and act by accessibility label selector, never by
coordinates read off a screenshot. In order:

1. **Start.** `pnpm run device:stack start` leases the harness emulator with its own Metro
   and the matching dev build, then waits for today's page. The first run on a Mac
   [creates the template](device-stack.md#template-and-builds). `start --fresh` resets the
   app data.

   Drive the device through the stack; a hook blocks direct `adb` and `agent-device`
   calls, and the maintainer's own emulator (`liftlog_audit_34`) is never the target. A
   sandboxed agent follows [sandboxed agents](#sandboxed-agents) instead.

   | To                                  | Run `pnpm run device:stack ...`      |
   | ----------------------------------- | ------------------------------------ |
   | Open a route                        | `open <path>`                        |
   | Read, press, fill, wait, screenshot | `device <command> [args]`            |
   | Change a system setting             | `adb shell <command>`                |
   | Query the app database              | `sql "<query>"`                      |
   | Check motion (off by default)       | `motion on`                          |
   | Check a pressed state               | `capture-press <label>`              |
   | Swipe inside an element             | `swipe <@ref> <direction> <percent>` |
   | Read the app or Metro log           | `logs [js\|metro]`                   |

   Open [device stack](device-stack.md) when one of these refuses or fails, and for
   `CAPACITY`, `LEASE_LOST` or `BUILD_FAILED`.

   After editing code on a running lease, confirm the edit is on screen before
   collecting evidence. Fast Refresh normally shows it within seconds, but a lease can
   keep running the old bundle: run `pnpm run device:stack device metro reload`, and if
   the edit is still missing, `stop` and `start`. The log of the Metro that missed it
   is then `.device-stack/metro.previous.log`. Read the screen with
   `device snapshot --force-full`, since a plain repeated `snapshot` can print only
   "unchanged".

2. **Reach the screen** from the [route map](#route-map):
   `pnpm run device:stack open <path>` opens `liftlog:///<path>` on the lease's emulator
   and waits for its activity. It spaces consecutive links on the same lease at least
   3 s apart, including across concurrent commands, since rapid links drop the app to the
   dev launcher. Each command rechecks its lease before it sends the link. The command
   refuses full URLs, dev-client links, quotes and spaces. The route renders shortly after
   the activity, so confirm the screen with `pnpm run device:stack device wait text <title>`
   or `device snapshot -i`. Act through label selectors with `--settle`, such as
   `device press 'label="Rename workout"' --settle` or
   `device fill 'label="Set 1 reps"' 8 --settle`: a selector resolves against the screen at
   dispatch, while an `@ref` read during a sheet or keyboard animation can land on another
   control, and `--settle` returns the settled UI diff that replaces a follow-up snapshot.
   An `AMBIGUOUS_MATCH` lists the candidates; narrow with `role=button` or use a fresh
   `@ref`. Dropdown menu items are listed as `[group]`, not `menuitem`, so use the fresh
   `@ref` when another control shares the label. When Android
   `device fill <target> <text>` fails its verification, focus the field with
   `device click @<ref>`, using the `text-field` ref from `device snapshot -i` (a label
   can also match the field's caption), and enter the text with `device type <text>`.
3. **Prove style facts** through the React DevTools hook. A reviewed screenshot stays
   the evidence; this read backs it up wherever a style fact is the claim.
   `react-devtools get component` shows props but dehydrates nested `style` (`"{…}"`),
   so read the host `Text` through CDP instead (the wrapper points target discovery at
   the lease's Metro; pick the target where
   `runtime eval --expr '1+1'` answers):

   ```sh
   pnpm run device:stack device cdp target list
   pnpm run device:stack device cdp target select <target-id>
   pnpm run device:stack device cdp runtime eval --expr '(()=>{const T="Workout",h=globalThis.__REACT_DEVTOOLS_GLOBAL_HOOK__,flat=s=>Array.isArray(s)?Object.assign({},...s.map(flat)):(s||{}),txt=c=>typeof c==="string"?c:Array.isArray(c)?c.filter(x=>typeof x==="string").join(""):"";for(const id of h.renderers.keys())for(const r of h.getFiberRoots(id)){const st=[r.current];while(st.length){const f=st.pop();if(f.type==="RCTText"&&txt(f.memoizedProps.children)===T)return JSON.stringify(flat(f.memoizedProps.style));if(f.sibling)st.push(f.sibling);if(f.child)st.push(f.child)}}return "not found"})()'
   ```

   Set `T` to the visible text; the result includes `fontFamily`
   (`InstrumentSans_700Bold` for the Workout heading).

4. **Prove accessibility facts** from two sources, since the snapshot lists views hidden
   from screen readers. A role fact (heading, button) comes from
   `pnpm run device:stack device snapshot --raw`, which reports it per node:
   `"heading": true` on a sheet title, `kind` on a button. Hidden-ness
   (`importantForAccessibility="no-hide-descendants"`) comes from a compressed
   uiautomator dump, which leaves hidden views out. The dump is killed while an
   agent-device session is open, so close the session first and reopen the app after:

   ```sh
   pnpm run device:stack device close
   pnpm run device:stack adb shell 'uiautomator dump --compressed /sdcard/a11y.xml'
   pnpm run device:stack adb exec-out cat /sdcard/a11y.xml
   pnpm run device:stack device open com.borakaraca94.liftlog
   ```

   A hidden view's text is absent from the dump.

5. **Read the logs** when an action has no visible effect or the app closes:
   `pnpm run device:stack logs [js|metro] [--lines N] [--grep re]` prints the last N
   matching lines (default 50, at most 500) of the lease's JS log, the default, or its
   Metro log. The JS log holds `ReactNativeJS` output and `AndroidRuntime` native crashes
   from `start` onward; each lease starts both logs empty. Fast Refresh after a debug edit
   may reset sheet state: reopen the sheet from its entry point before retrying the
   reproduction.
6. **Red proof on the base commit** for a new test, in a throwaway worktree so the
   checkout stays untouched. The worktree has no `node_modules`; link the checkout's
   and skip pnpm's dependency check, which would otherwise try to reinstall:

   ```sh
   wt=$(mktemp -d)/base
   git worktree add --detach "$wt" <base>
   ln -s "$PWD/node_modules" "$wt/node_modules"
   cp <new test file> "$wt/<new test file>"
   (cd "$wt" && pnpm --config.verify-deps-before-run=false run test <new test file>)
   git worktree remove --force "$wt"
   ```

   The test must fail there; `git status` in the checkout is unchanged afterwards.

7. **Stop.** `pnpm run device:stack stop` closes the session and stops only what `start`
   started and still passes its identity check; anything that fails it is listed as
   `untrusted` and left running.

### Sandboxed agents

A Docker Sandbox reaches its checkout's Android lease through the lease broker
([ADR-0009](adr/0009-sandboxed-agents-reach-device-stacks-through-a-lease-broker.md)).

Launch an issue from the main checkout on the Mac with `pnpm run sandbox <n>`
(`--agent <agent>` picks the sandbox agent, default `codex`). Create the harness template
once using the [recipe](#recipe) first. The launcher runs steps 1-3 in order and stays in
the foreground with the broker. It prints `HANDOFF` only after the sandbox's own client
reaches the broker's running lease for that checkout, then `sbx run liftlog-<n>` attaches
the agent. A failed setup or broker startup, or a sandbox that reaches no lease or another
lease, exits 1 without a handoff and stops the broker it started.

1. **Host setup.** The launcher creates the linked worktree `../liftlog-<n>` with
   `pnpm run worktree <n>`, or reuses one on `issue-<n>`, and runs
   `pnpm install --frozen-lockfile` there on the Mac. Each checkout needs its own
   macOS dependencies for host Metro.
2. **Sandbox mount.** The launcher creates the dedicated sandbox `liftlog-<n>` with the
   worktree as its writable workspace (`sbx create --name liftlog-<n> codex <worktree>`),
   or reuses one that mounts it, and refuses one that mounts another path.
   The broker client needs only this mount and a Linux Node.js runtime. If the sandbox
   image lacks Node.js, the launcher stops before the broker starts: install the runtime
   in the sandbox outside the checkout, for example
   `sbx exec -u root liftlog-<n> sh -c 'apt-get update && apt-get install -y nodejs'`.
   If the sandbox also needs Git, the linked
   worktree's `.git` file refers to the Git common directory at its host path. See
   [ADR-0009](adr/0009-sandboxed-agents-reach-device-stacks-through-a-lease-broker.md#context)
   for the implications of mounting it.
3. **Start on the host.** The launcher runs
   `pnpm run device:stack broker --sandbox liftlog-<n>` from the linked worktree. From main,
   `pnpm run device:stack broker` uses `"sandbox": "liftlog-dev"` in
   `~/.liftlog-device-stack/config.json`. The foreground broker starts the checkout's
   lease and Metro, listens on `127.0.0.1` at the slot's broker port (8092 or 8093, or
   `brokerPorts` in the host config), adds `localhost:<broker port>` to the selected
   sandbox's network policy, and writes an owner-only credential to the checkout's
   `.device-stack/broker.json`. A linked checkout requires `--sandbox`, and a second
   broker for the same checkout exits with `BROKER_RUNNING`. Concurrent checkouts
   need separate sandboxes and enough slots in the host's [capacity](device-stack.md#capacity).
4. **Drive Android from the sandbox.** From the mounted checkout root, run
   `node scripts/lease-broker-client.mjs <command> [args]`. It prints the command's output
   and exits with its code. Without the checkout's credential it exits 1 with
   `NO_CREDENTIAL` naming the checkout; when the broker cannot be reached it exits 1
   with `BROKER_UNREACHABLE` naming the host and port. Neither prints the credential.
   Host Metro picks up edits in the mounted checkout. Use `metro-reload` to reload the
   app. Keep dependency installs, adb, agent-device, the emulator and `device:stack`
   on the host. A Linux install into the mount would replace Metro's macOS dependencies.
5. **Stop.** Use `stop` through the client or Ctrl-C on the host; either ends the
   launcher too. A host release through `stop` or `gc` also ends the broker. Cleanup removes that broker's
   credential and network rule. The checkout retains its recordings and screenshots.

| Command                        | Runs on the lease                                                |
| ------------------------------ | ---------------------------------------------------------------- |
| `start`                        | `start`: the running lease, or a repair                          |
| `fresh`                        | `start --fresh`                                                  |
| `status`                       | `status`                                                         |
| `stop`                         | `stop`, then the broker exits                                    |
| `logs [js\|metro] [N]`         | `logs` with `--lines N` (default 50)                             |
| `open <path>`                  | `open <path>`, a [route map](#route-map) path                    |
| `snapshot`                     | `device snapshot -i`                                             |
| `press @ref`, `longpress @ref` | `device press @ref`, `device longpress @ref`                     |
| `fill @ref <text>`             | `device fill @ref <text>`                                        |
| `type <text>`                  | `device type <text>`                                             |
| `wait <text>`                  | `device wait text <text>`                                        |
| `back`                         | `device back`                                                    |
| `scroll up\|down\|left\|right` | `device scroll <direction>`                                      |
| `swipe @ref <direction> <pct>` | `swipe @ref <direction> <pct>`, inside the ref's element         |
| `metro-reload`                 | `device metro reload`                                            |
| `motion on\|off`               | `motion on\|off`                                                 |
| `screenshot <name>`            | `device screenshot .device-stack/screenshots/<name>.png`         |
| `record-start <name>`          | Starts recording at `.device-stack/recordings/<name>/<name>.mp4` |
| `record-stop`                  | Stops and exports the active recording                           |

A `<text>` starts with a letter or digit and holds up to 100 letters, digits, spaces and
`.,:!?'()+-`; a `<name>` starts with a lowercase letter or digit and holds up to 64 lowercase
letters, digits and hyphens; a `<direction>` is `up`, `down`, `left` or `right` and a `<pct>` a whole
number from 1 to 90. Use a new name for each recording. The broker answers
`UNAUTHORIZED` to a missing or wrong credential, and `REFUSED` to any other command or to
an argument that is a flag, names a serial or path, or fails its pattern; neither runs
anything.

### Route map

Paths from `src/app`; route groups drop out of the URL. Read IDs from the
lease's app database with `pnpm run -s device:stack sql "<query>"`, for example
`sql "SELECT id, name FROM workout_templates"`. Read settings from `app_meta` with
`pnpm run device:stack sql "SELECT key, value FROM app_meta WHERE key LIKE 'settings.%'"`.

| Deep link path                                   | Screen                         | Needs                                                      |
| ------------------------------------------------ | ------------------------------ | ---------------------------------------------------------- |
| `workout`                                        | Today's page                   | -                                                          |
| `workout/active/edit-exercises`                  | Active workout exercise editor | active workout                                             |
| `workout/exercise/<workoutExerciseId>`           | Active workout exercise        | exercise of the active workout                             |
| `workout/exercise/<workoutExerciseId>/history`   | Exercise history               | exercise of the active workout                             |
| `exercises`                                      | Exercises                      | -                                                          |
| `exercises/new`                                  | New exercise                   | -                                                          |
| `exercises/<exerciseId>`                         | Exercise details               | seeded exercise                                            |
| `exercises/edit/<exerciseId>`                    | Edit exercise                  | custom exercise (`is_custom = 1`)                          |
| `settings`                                       | Settings                       | -                                                          |
| `update-details`                                 | Update details                 | -                                                          |
| `workouts/<workoutId>`                           | Workout details                | `completed` workout                                        |
| `workouts/edit/<draftId>?sourceWorkoutId=<id>`   | Edit workout                   | `historical_edit_draft` (Workout actions → Edit workout)   |
| `workouts/edit/exercise/<workoutExerciseId>`     | Edit workout exercise          | exercise of the edit draft                                 |
| `workouts/backfill/<draftId>`                    | Historical draft               | `historical_draft` (Jump to date → past day → Log workout) |
| `workouts/backfill/exercise/<workoutExerciseId>` | Historical workout exercise    | exercise of the historical draft                           |
| `workouts/templates`                             | Templates                      | -                                                          |
| `workouts/templates/new`                         | New template                   | -                                                          |
| `workouts/templates/<templateId>`                | Template details               | seeded template                                            |

Sheets have no route; reach them from their entry point by label:

| Sheet      | Entry point                                                    | Label                                                                    |
| ---------- | -------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Rest timer | Beside the workout or exercise name (`rest-timer-trigger.tsx`) | `Rest timer` (idle), `Rest timer <time> remaining` or `paused` (running) |

The dev seed has no active workout: start one from today's page with
`label="Start <template> workout"` or `label="Start empty workout"`.

## Evidence

Record one evidence comment in the active GitHub issue:

- the pushed commit
- each acceptance criterion with its evidence (existing test, new test, or device check)
- device checks performed, with screenshots attached when they are the evidence
- limitations and outstanding device checks

For replacing a planned proof, follow [ticket evidence](tickets.md#evidence).

The assertions are the evidence: link tests and existing evidence rather than copying
output. Record a failed or blocked check explicitly; it keeps the work open.
