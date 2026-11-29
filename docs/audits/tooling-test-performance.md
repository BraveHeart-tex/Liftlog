# Tooling test performance and resource lifecycle

## Executive summary

LiftLog's tooling project spent most of its time launching Node for short fake
commands and running eight real Expo fingerprints. The harness also left a
foreign-listener fixture alive after the GC conflict test. Jest could finish every
assertion while the fixture kept the worker's event loop alive.

Matched parallel runs were 19–35% faster, and the process trace recorded
about 2,000 fewer completed child calls. The changes keep the 23 suites and all 188 original cases and add one cleanup
regression. The largest reduction comes from running short-lived fake device and
GitHub commands inside the CLI process. Device stack and ticket CLI entry points
still run in separate Node processes. The tests retain real process groups,
signals, lock races, HTTP, pipes, Git worktrees, detached builds, and Expo
fingerprints. The full run remains above 10 seconds on the measured machine.

## Reproducible baseline

Measurements use Linux arm64 with eight CPUs visible to Node, Node **22.15.0**
from `.nvmrc`, pnpm 11.2.2, Jest 29.7.0, and the existing lockfile.
The baseline is `f242ba6f6ed1d5d4680c2cc20c515dac8102ddf0`. Run the baseline and
the updated revision on the same machine, alternate revisions if measuring drift,
and keep other CPU-heavy work idle. A detached baseline checkout can share the
same installed dependencies when both revisions use the same lockfile.
The quoted percentages use elapsed command wall time, including pnpm and Jest
startup. Jest's reported seconds exclude part of that startup.

```sh
node --version
pnpm --version
node -p 'require("node:os").availableParallelism()'

out=$(mktemp -d)
time pnpm run test:tooling --json --outputFile="$out/default.json"
time pnpm run test:tooling --maxWorkers=4 --json --outputFile="$out/4.json"
time pnpm run test:tooling --maxWorkers=2 --json --outputFile="$out/2.json"
time pnpm run test:tooling --runInBand --json --outputFile="$out/serial.json"
time pnpm run test:tooling device-stack-build-key --runInBand
```

Jest defaults to seven workers on this host. The serial baseline below is timed
through the results summary because the leaked child kept Jest alive afterward.
For experiments, `--detectOpenHandles` ran as its own serial diagnostic. The
reported original 168.665 seconds with that flag cannot estimate parallel overhead.

| Invocation                            | Baseline wall (s) | Updated wall (s) | Observation                                |
| ------------------------------------- | ----------------: | ---------------: | ------------------------------------------ |
| Default, warmed comparison            |             24.02 |            19.34 | 19% faster in this pair                    |
| Four workers, warmed comparison       |             27.02 |            21.29 | 21% faster in this pair                    |
| Two workers                           |             47.37 |            30.91 | 35% faster in this pair                    |
| Default, two other updated samples    |                   |      16.26–17.80 | Both passed                                |
| Serial baseline                       |  82.59 to summary |                  | A live child prevented normal exit         |
| Serial `--detectOpenHandles`, updated |                   |            59.32 | All tests passed and Jest exited by itself |
| Isolated updated build-key suite      |                   |            10.98 | Nine tests, eight real Expo fingerprints   |

The reported starting point was 52.495 s in Jest. A separate reproduction
at this checkout reported 51.419 s and a fake-logcat ordering failure under
load. The clean re-run reported 23.430 s in Jest. The fastest updated
default sample reported 15.095 s in Jest. That baseline spread makes
single-run or cross-machine speedup claims unreliable. The four-worker and
default warmed comparisons were sequential on the same machine with the
same installed dependency versions, with the baseline in a temporary
checkout. Four workers are a useful diagnostic setting and the default was
at least as fast in the successful samples, so worker defaults remain in
place.

### Suite and test timings

Four-worker profiling samples with the same probes enabled on each revision.

| Suite                        | Before (s) | After (s) |
| ---------------------------- | ---------: | --------: |
| `device-stack-start`         |     13.390 |    10.116 |
| `create-issue`               |     13.055 |     2.761 |
| `device-stack-build-key`     |     12.881 |    16.922 |
| `device-stack-broker`        |     11.360 |    11.153 |
| `device-stack-host-commands` |     10.056 |     8.193 |
| `device-stack-lease`         |      7.533 |     5.969 |
| `device-stack-device`        |      6.984 |     9.749 |
| `device-stack-gc`            |      6.101 |     3.301 |
| `device-stack-cache`         |      4.629 |     2.921 |
| `conditional-active-lint`    |      4.249 |     6.610 |
| `device-stack-lock`          |      4.056 |     2.178 |
| `device-stack-metro`         |      3.458 |     1.658 |
| `sandbox-issue`              |      2.941 |     2.808 |
| `validate-changed`           |      2.082 |     1.932 |
| `agent-format-hook`          |      1.907 |     1.831 |
| `test-scripts`               |      1.638 |     3.353 |
| `finish-issue`               |      0.860 |     0.862 |
| `start-issue`                |      0.684 |     0.686 |
| `device-stack-limit`         |      0.364 |     0.388 |
| `device-stack-harness`       |      0.345 |     0.364 |
| `new-worktree`               |      0.198 |     0.215 |
| `doc-links`                  |      0.057 |     0.342 |
| `ticket-lint`                |      0.036 |     0.034 |

The Jest JSON records each suite's `endTime - startTime` and each assertion's
`duration`. For the slowest cases in any sample, run the following with its JSON
path. A build-key assertion can spend most of its duration awaiting work already
started in another test's setup. Suite totals are elapsed times and overlap.

```sh
node -e '
const { testResults } = require(process.argv[1]);
const times = testResults.flatMap(s => s.assertionResults.map(t => [
  t.duration ?? 0, s.name.split("/").pop(), t.fullName
]));
console.table(times.sort((a, b) => b[0] - a[0]).slice(0, 15));
' "$out/4.json"
```

The slowest baseline assertion in the four-worker profile was deep-link
spacing at 3.803 s. The permitted device command matrix took 3.307 s.
The build-key assertions for JDK/Gradle inputs and a local module edit spent
3.271 s and 2.985 s awaiting queued results. The link-spacing test stayed
around 3.5 s after the change because it still exercises the real guard.
The device matrix retains its real subprocess calls and is sensitive to
concurrent CPU load.

In the warmed baseline profile each worker's first suite spent about
0.44–0.45 s before Circus `run_start`. Most subsequent suites spent
0.03–0.06 s. A cold isolated GC trace took 2.51 s to reach `run_start`,
including load and transformation. Across the normal start, broker,
host-command and GC files, baseline `afterEach` totals were about 0.32,
0.17, 0.15 and 0.19 s. Build-key's baseline `beforeAll` took 3.03 s,
including the first real fingerprint, with about 0.05 s in `afterAll`.
The validator's `afterEach` total was about 0.03 s. These timings put
setup and cleanup well below the repeated command and fingerprint costs.

## Resource lifecycle

### Confirmed worker exit failure

The GC conflict test introduced a foreign listener with
`node -e 'setInterval(() => {}, 1000)'`. It added the PID to the harness list.
Teardown still required a fixture path in the process command line, which this
fixture deliberately lacked. The child used ignored stdio but retained a
referenced child-process handle in Jest. Under parallel execution, Jest 29's
worker pool gave the worker 500 ms to exit, forcibly killed it, and left the
live interval process reparented to PID 1. A serial run showed the same defect
as a hang after results. The interval lives in the child. A timer or request
in the Jest environment could not account for the observed child PID.
[GC suite](../../tests/tooling/device-stack-gc.test.ts)

```sh
# On the baseline, use another terminal to examine the child after the results.
pnpm run test:tooling device-stack-gc --runInBand -t 'unverifiable process'
# Find the Node -e fixture under this run's Jest PID.
ps -axo pid,ppid,pgid,stat,command
```

The isolated baseline passed its assertion and still had the live child.
A full parallel baseline found the same command under PPID 1 after Jest
returned. Terminating only the observed fixture child let the isolated Jest
process exit. The fixed harness owns every direct child it launches, including
the GC stand-in, and waits for its `close` event before deleting fixtures.
A separate process-table sweep covers children that detached from the CLI before
they could register. It matches suite-specific paths instead of the shared
production script path, and signals groups only when the matching process leads
its group. The harness regression checks cleanup of an unmarked child while its
process and pipes are still open, and the existing detached-child regression
checks the fallback. [Harness](../../tests/tooling/device-stack-harness.ts)
[Harness regressions](../../tests/tooling/device-stack-harness.test.ts)

### Other lifecycle findings

- An early failed assertion could leave a paused device CLI or a foreground broker
  alive because the old harness did not track the returned child until the script
  had exited. Registering the child immediately also lets teardown end its
  process group when a test times out at an orchestration barrier. The fake Metro
  and broker clients now handle spawn errors, and the Metro readiness wait rejects
  if the child exits before listening.
- The standalone broker client fixture, the doc-link error fixture, and
  validation stage log directories escaped test cleanup. The first two now remove
  their checkout or directory. The validator still writes its real stage logs
  under the test's private `TMPDIR`, so the fixture owns those logs as well.
- A baseline start assertion observed `agent-device open` in the fake call log
  before the already-spawned fake logcat had been scheduled. Faster fakes made the
  same race visible when a test replaced the log or removed a worktree. The
  harness now waits for the real fake logcat child to write its first line through
  inherited stdio. The original launch-order and log-content assertions still
  run. The stop test waits for the two processes to exit instead of sleeping for
  a fixed 200 ms.

The isolated baseline also produced an empty Jest `openHandles` list with
`--detectOpenHandles` while an independent PID scan still showed the child.
The suite-end resource snapshot identified a live `ChildProcess` matching the
foreign-listener argv. The audit used that process evidence because the detector
did not report this fixture. Sampling after updated suites found no surviving
test-origin child process or lingering server, socket, watcher, or referenced
timer associated with a failed exit. A private `TMPDIR` run of the broker
client and validator reproduced one leftover directory apiece on the baseline
and zero on the updated code.

A stress run of two independent Jest invocations found a broker readiness
timeout before port reservations were added. The failed run did not preserve
enough stderr to attribute that occurrence to a bind collision. The harness
now reserves each probe port across all tooling workers until fixture teardown,
and broker readiness errors include early exit status and captured stderr.
Both invocations passed when the stress run was repeated.

## Ranked performance findings

A Node preload timed captured synchronous calls and asynchronous children
that reached `close`. Each worker flushed its records at suite teardown.
A separate Jest Circus environment timestamped hooks and collected resource
types. The trace recorded **5,558 / 3,580** completed child calls
(before / after). Cumulative durations include scheduler delay and overlap
between tests and nested commands. They cannot be added up to estimate wall time.

| Command                       | Before calls | Before cumulative s | After calls | After cumulative s |
| ----------------------------- | -----------: | ------------------: | ----------: | -----------------: |
| `adb`                         |          738 |               15.83 |          12 |               0.32 |
| `lsof`                        |          372 |                7.60 |           5 |               0.12 |
| `agent-device`                |          245 |                4.83 |          46 |               1.06 |
| `gh`                          |          518 |               11.24 |         103 |               1.90 |
| `ps`                          |        1,973 |                7.75 |       1,770 |               8.28 |
| `git`                         |          810 |                2.16 |         811 |               2.56 |
| `expo-modules-autolinking.js` |           16 |                9.94 |          16 |              11.59 |
| `ExpoConfigLoader.js`         |            8 |                5.86 |           8 |               7.68 |
| `validate-changed.mjs`        |           15 |                1.54 |          15 |               1.41 |

1. **Cold Node launches dominated repeated fake device commands.** `adb`, `lsof`
   and `agent-device` repeatedly parsed the same tiny fixture and performed a
   handful of reads, writes, or lookups. The in-process replacements operate at
   the captured synchronous command boundary and call the executable's same
   implementation with the same argv. One full start case keeps external command
   execution. Inherited-stdio forwarding, environment filtering, emulator and
   logcat process identity, Metro's listener, the build worker, and SIGKILL
   recovery all continue to cross real process boundaries.
2. **Real Expo fingerprint discovery is now the critical path.** Each of eight
   cases starts Expo discovery subprocesses and evaluates the actual checkout
   inputs. The tests assert changes in the native inputs and stability for excluded
   inputs. Worktree copies already reuse the fixture, and only the cases that
   need fingerprints compute them. Changing the source fixture requires evidence
   that it sees the same plugins, native modules, and exclusions.
3. **Ticket operations spent significant time starting fake `gh`.** Create,
   resume, and manifest cases performed many stateful fake Project calls. The CLI
   and manifest-to-ticket subprocesses stay real. Two cases keep executable
   `gh` calls for success and partial failure/resume, including exit status and
   stderr. All other cases use the same stateful fake without process startup.
4. **Process lookups and CLI bootstrap remain material.** Device stack relies on
   real `ps` for PID, argv and process-group evidence. Refusal matrices also
   start a Node CLI for each permutation. Keep real process inspection for the
   ownership tests and consider a pure validation boundary for the matrices.
5. **Other costs are smaller.** The deep-link spacing case intentionally measures
   the real three-second guard. Registry and fake-state polling already use short
   waits and ordering barriers. The validator initializes disposable Git repos
   and executes fake pnpm stages, usually off the critical path. The trace shows
   Git across the project cost less than a single large device-command category.
   Babel startup is noticeable in each worker's first suite. The suite uses
   Babel-Jest rather than launching TypeScript compilation in each case. The
   standalone ESLint cases do start real ESLint to prove the lint contract.

### Test architecture and coverage

- CLI argument parsing, output format, exit status, environment inheritance and
  forwarded stdio retain subprocess coverage. HTTP broker authentication,
  allowlist routing, and shutdown retain real loopback connections. Device
  ownership, concurrent acquire/GC, locking and stale-lock recovery, signal
  delivery, and detached cleanup retain real OS process identities. No suite was
  moved out of the default command.
- The short-lived fakes stand in for external tools the suite already faked.
  The updated harness still records exact arguments, outputs and state changes.
  Fixture state and temporary directories are independent between cases. Suite
  executables and seeded immutable builds can be reused safely. Sharing a live
  lease would make test order determine the registry, logs, and running state.
- The test-name comparison uses `(suite basename, fullName)` as the key.
  Every baseline name is present and passing in the updated run. The only added
  case covers cleanup of a child whose argv does not identify its fixture.

- Final default and four-worker runs passed all 189 cases. Two independent
  four-worker Jest invocations run at the same time also passed all 189 cases
  each. No run reported a forced worker exit.
- The separate serial `--detectOpenHandles` run passed all 189 cases with an
  empty open-handle list and exited normally. The post-run process audit used
  an environment marker inherited only by that invocation to distinguish its
  children from other test or device activity.
- The unchanged build-key suite alone took 10.98 s wall. The measured facts
  support targeting fingerprints and the remaining CLI matrix in follow-up
  work. Platform-specific timings are from Linux arm64. No Android device or
  Mac performance measurements were part of this audit.

## Reproducing the process and hook traces

Save the following preload as `$out/children.cjs`. It records completed
launches and pending children at suite teardown. Use it only against the
local tooling fixtures, whose argv contains synthetic inputs.

```js
const cp = require('node:child_process');
const { appendFileSync } = require('node:fs');
const { syncBuiltinESMExports } = require('node:module');
const { performance } = require('node:perf_hooks');
const records = [];
const pending = new Set();
for (const method of ['spawn', 'spawnSync', 'execFileSync']) {
  const original = cp[method];
  cp[method] = function (file, args, opts) {
    const record = {
      method,
      file,
      args: Array.isArray(args) ? args : [],
      cwd: opts?.cwd
    };
    const start = performance.now();
    if (method !== 'spawn') {
      try {
        return original.apply(this, arguments);
      } finally {
        records.push({ ...record, ms: performance.now() - start });
      }
    }
    const child = original.apply(this, arguments);
    pending.add(record);
    record.pid = child.pid;
    child.once('close', (code, signal) => {
      pending.delete(record);
      records.push({ ...record, code, signal, ms: performance.now() - start });
    });
    return child;
  };
}
syncBuiltinESMExports();
function write(event) {
  const handles = process._getActiveHandles().map(h => ({
    type: h.constructor.name,
    pid: h.pid,
    args: h.spawnargs,
    fd: h.fd
  }));
  appendFileSync(
    process.env.LIFTLOG_CHILD_TRACE,
    JSON.stringify({
      event,
      pid: process.pid,
      argv: process.argv,
      cwd: process.cwd(),
      handles,
      pending: [...pending],
      records
    }) + '\n'
  );
  records.length = 0;
}
globalThis[Symbol.for('liftlog.audit.children')] = write;
process.on('exit', () => {
  if (records.length || pending.size) write('exit');
});
```

Save this as `$out/timing-environment.cjs`. The environment is still
Jest's Node environment. The original Babel transform and Jest setup
are exercised.

```js
const { appendFileSync } = require('node:fs');
const { performance } = require('node:perf_hooks');
const { TestEnvironment } = require(
  process.cwd() + '/node_modules/.pnpm/node_modules/jest-environment-node'
);
module.exports = class extends TestEnvironment {
  constructor(config, context) {
    super(config, context);
    this.path = context.testPath.split('/').pop();
    this.start = performance.now();
    this.events = [];
  }
  async teardown() {
    await super.teardown();
    globalThis[Symbol.for('liftlog.audit.children')]('suite ' + this.path);
    appendFileSync(
      process.env.LIFTLOG_HOOK_TRACE,
      JSON.stringify({
        path: this.path,
        events: this.events,
        end: performance.now() - this.start,
        resources: process.getActiveResourcesInfo()
      }) + '\n'
    );
  }
  handleTestEvent(event, state) {
    const { name, test, hook } = event;
    if (
      [
        'run_start',
        'run_finish',
        'test_start',
        'test_done',
        'test_fn_start',
        'test_fn_success',
        'test_fn_failure',
        'hook_start',
        'hook_success',
        'hook_failure'
      ].includes(name)
    ) {
      this.events.push({
        name,
        at: performance.now() - this.start,
        test: (test || state.currentlyRunningTest)?.name,
        hook: hook?.type
      });
    }
  }
};
```

```sh
export LIFTLOG_CHILD_TRACE="$out/children.ndjson"
export LIFTLOG_HOOK_TRACE="$out/hooks.ndjson"
NODE_OPTIONS="--require=$out/children.cjs" pnpm run test:tooling \
  --maxWorkers=4 --env="$out/timing-environment.cjs" \
  --json --outputFile="$out/profile.json"
```

Group `records` by executable basename and sum `ms`. For commands invoked
as `node path/to/script`, group by the script basename. For hook costs,
subtract `hook_start.at` from the next matching `hook_success.at` or
`hook_failure.at` and sum by suite and hook type. Compare the pending
children in the GC suite's record against the PID list after Jest returns.
Unreferenced, intentionally detached production children can appear in their
parent CLI's exit record before cleanup. The worker's suite record and
the post-run process scan distinguish that normal handoff from a leak.

For the controlled device-fake experiment, run the updated revision
with four workers once with `FAKE_EXTERNAL=1` in the test environment and
once with it unset. The clock measured 27.014 s and 22.270 s respectively
in Jest. Both used the updated cleanup and ticket fakes, so this
experiment measures the captured device command substitution independently.

## Agent verification workflow

1. During a local edit, run the nearest suite by path. Add `-t '<test name>'` for
   a single repro, then rerun the whole affected file.

   ```sh
   pnpm run test:tooling tests/tooling/create-issue.test.ts
   pnpm run test:tooling tests/tooling/device-stack-gc.test.ts -t 'unverifiable process'
   ```

2. For changes under `scripts/`, select the dependent tooling files explicitly.
   For example, `scripts/lease-broker-client.mjs` maps to the broker suite,
   `scripts/validate-changed.mjs` to the validator suite, and a shared device stack
   fixture to all `device-stack-*.test.ts` files. Jest's related-test graph cannot
   discover a script launched by path, a fixture read from disk, or the upstream
   CLI programs. Use the full tooling project for shared changes or ambiguous
   dependencies until the affected-test gate covers them. [Affected-test selection #209](https://github.com/BraveHeart-tex/Liftlog/issues/209)
3. Run `pnpm run validate:changed --base <sha>` at the shipping boundary. That gate
   already runs the full tooling project when files under `scripts/` or
   `tests/tooling/` change. The reusable CI job continues to run the full
   tooling project for its input changes and release preflight. The tooling
   workflow also watches the broker client, launcher, lint and Babel configuration,
   fingerprint inputs, and Markdown checked by the doc-links suite.
   [CI path filters](../../.github/workflows/ci-tooling.yml)
   [Reusable test workflow](../../.github/workflows/test.yml)

## Follow-up tickets

- Benchmark a focused native fixture against LiftLog's checkout for the real Expo
  fingerprints. Keep all native inclusion and generated/JS exclusion assertions.
  [Build-key fixture #212](https://github.com/BraveHeart-tex/Liftlog/issues/212)
- Move high-volume pure validation inputs in process only after mapping the
  original CLI and broker contract assertions. Compare process counts and keep
  explicit integration cases for routing, ownership, and failure status.
  [Device stack validation #211](https://github.com/BraveHeart-tex/Liftlog/issues/211)
- Select affected test suites at the validation gate and retain a full-run mode
  for shared inputs and shipping checks. [Affected-test selection #209](https://github.com/BraveHeart-tex/Liftlog/issues/209)
