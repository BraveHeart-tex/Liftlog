# Test effectiveness and regression confidence

## 1. Executive summary and inventory

The best immediate trade is to do less work at four expensive boundaries: Expo
fingerprint discovery, device stack argument rejection, Android prebuild and the
synthetic Expo Router probe. Preserve SQLite transactions, OS process ownership,
cross-process locks, loopback broker behavior and Android release artifact
checks. Coverage is weakest at several consequential transitions: restoring a
large Backup, applying an Active workout exercise draft over changed persisted
state, pacing concurrent deep links and selecting the correct Android exact
alarm API. Targeted fault injections exposed gaps in backup rollback, alarm dispatch and
shipping validation, and a concurrent CLI probe reproduced a pacing failure.

The inventory uses `4a09820`, the completed tooling audit, for comparability.
During this audit, [#209](https://github.com/BraveHeart-tex/Liftlog/issues/209)
shipped as [`d87ed18`](https://github.com/BraveHeart-tex/Liftlog/commit/d87ed18b3a24278b871e395fe29109ce732004d4).
The agent strategy below uses the shipped selector. It adds 11 tooling cases
and leaves the other projects unchanged. The previous audit retained all 188
original tooling cases, added one cleanup regression, reduced completed child
calls from 5,558 to 3,580 and improved matched parallel wall times by 19–35%.

| Verification lane   |               Files |        Cases at `4a09820` | Existing execution evidence and boundary                                                                                                                                                                                                    |
| ------------------- | ------------------: | ------------------------: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Jest app            |                  60 |                       467 | 30.907 s in matching CI. Expo Android Jest preset, product logic, stores, rendered components and real in-memory SQLite.                                                                                                                    |
| Jest native         |                   2 |                        14 | 9.602 s in matching CI. Expo prebuild, shell scripts with fake build tools and one Jest native-mock compatibility probe.                                                                                                                    |
| Jest tooling        |                  23 |                       189 | 41.132 s in matching CI. The previous local audit measured 16.26–19.34 s default wall and 30.91 s with two workers. Node, processes, Git, filesystem, HTTP and external-tool doubles.                                                       |
| Gradle JVM          |                   6 |               42 declared | 37 updater and five exact alarm cases passed at `f242ba6`. Gradle took 3m 25s in that run, plus about 5 s for prebuild and 24 s for SDK packages. Matching `4a09820` prebuild succeeded and Gradle hit Maven Central HTTP 429 before tests. |
| TypeScript contract | 1 dedicated fixture | 1 negative type assertion | `tests/types/button.tsx` checks icon-only label requirements through the whole-project TypeScript check.                                                                                                                                    |
| Device and release  |           On demand |                         — | Harness emulator checks and signed release preflight. The verification recipe names entry points and recorded proof.                                                                                                                        |

Jest discovered 85 files without executing the projects. The case counts and
timings above come from existing CI logs and the previous audit. A suite
duration records elapsed time and can overlap other files. The 60 app suites
include 13 `.db.test.ts` files with 56 cases and eight rendered `.tsx` files with
12 cases. Two further Backup service cases use real SQLite. The app project owns
the SQLite layer through the adapter. Device checks have separate resource and
evidence requirements.
[App CI](https://github.com/BraveHeart-tex/Liftlog/actions/runs/46272495135) ·
[Native CI](https://github.com/BraveHeart-tex/Liftlog/actions/runs/46272495174) ·
[Tooling CI](https://github.com/BraveHeart-tex/Liftlog/actions/runs/46272495309) ·
[Kotlin success](https://github.com/BraveHeart-tex/Liftlog/actions/runs/46270265656) ·
[Kotlin dependency failure](https://github.com/BraveHeart-tex/Liftlog/actions/runs/46272495179) ·
[Project configuration](../../jest.config.js) ·
[Previous tooling timings](tooling-test-performance.md#reproducible-baseline).

## 2. Architecture assessment and regression value

Likelihood is qualitative and reflects reachable inputs, how often the boundary
changes and known regressions. Impact reflects effects on users, persisted data,
shared resources or the ability to ship. Cases sharing source lines can still
protect different outcomes, especially SQL selection versus mapping, package
installer events versus application state and fake executable arguments versus
actual process ownership.

| App family (files / cases)         | Boundary and unique protection                                                                                                                                                                                                                                                   | Risk and maintenance judgment                                                                                                                                                                                     |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Workouts (14 / 96)                 | Five SQLite files cover completion, historical saves, high-volume set writes, update exclusion and picker recency. Set form rendering proves save, invalid input, copy, delete confirmation and exclusion on unmount. Helpers prove date, ordering, filtering and display rules. | **KEEP** transaction, identity and callback wiring. The history suite took 6.363 s and set form 14.932 s in the cited cold CI run. Fixture complexity reflects real data relationships.                           |
| Progress (3 / 58)                  | Pure scoring, display and record comparisons across tracking types. SQL tests distinguish limit on workouts from limit on sets and check the intended indexes and limit probe.                                                                                                   | **KEEP** materially different tracking types and query contracts. Drop the synthetic pagination duplicate described below.                                                                                        |
| Exercises (2 / 11)                 | SQLite covers normalized names, rename and archive behavior, and staged catalog and child writes for workout and template drafts. Rendered row proves its accessible behavior.                                                                                                   | **KEEP** name conflict and staged integration. Add active-specific concurrency and rollback.                                                                                                                      |
| App updates (7 / 106)              | Coordinators and presenters cover malformed or ineligible releases, Update exclusion, stale attempts, cancellation, permission and recovery. Diagnostics tests guard privacy and failure reporting.                                                                              | **KEEP** distinct state transitions and visible actions. Fake release, native and telemetry ports keep them cheap. Presentation cases that exercise the same copy-free branch can share a table when next edited. |
| Rest timer (9 / 50)                | Fake clock, storage, alarm and notification ports cover deadlines, restart recovery, permission, delivery policy and safe diagnostics. Two rendered files cover changed seconds reaching Start and preset editor wiring.                                                         | **KEEP** deterministic transitions and the #202 input regression. Native delivery and gestures remain device boundaries. The rendered files took 6.861 s and 6.495 s elapsed in cold CI.                          |
| Backup (5 / 17)                    | Codec and safety tests cover old formats, invalid references, import preview and persistent Safety backup. Real SQLite covers replace-all, and the service checks sequencing with timer and notification ports.                                                                  | **KEEP** validation at parsing, repository and service entry points because their side effects differ. Add late rollback and a large valid Backup.                                                                |
| Steps and Settings (3 / 16)        | Local calendar and DST rules, SQLite bulk write, cached rows and synchronization metadata, and defaults for portable preferences.                                                                                                                                                | **KEEP** DST, invalid dates, rollback and Android variable limits. Consolidate the repeated success paths. Sync and Android mapping remain exposed.                                                               |
| Shared UI and libraries (12 / 105) | Sheet and dialog lifecycle, Android Back, accessibility labels, date and unit utilities, live query invalidation and error observability. CSS and typography check generated artifacts and source conventions.                                                                   | **KEEP** roles, Back, stale callbacks and query refresh. Static class and type checks can own rules they already express. Keep compiled styles as evidence for emitted CSS.                                       |
| DB foundations (3 / 6)             | Real migration functions, foreign keys, historical edit-draft cleanup, normalized exercise names, equipment migration resume and valid seeded rest timer presets.                                                                                                                | **KEEP** real migration and older data, including SQLite-specific failure and restart risk. The initialization tests replay the functions and do not drive the provider lifecycle.                                |
| App compatibility (2 / 2)          | Synthetic Expo Router navigation and Jest CSS setup.                                                                                                                                                                                                                             | **REMOVE** the unused router helper probe from routine checks. **KEEP** the style probe provisionally because no app test proves CSS class resolution across that transform.                                      |

The following costs and behaviors cover the remaining test files and checks.

| Lane or family                           | Boundary and unique protection                                                                                                                                                                                                                     | Risk and maintenance judgment                                                                                                                                                                                                     |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Device stack (12 files)                  | Real CLI processes and locks, PID and process-group checks, loopback HTTP, Git worktrees, filesystem records and detached builds. adb, Gradle, Expo CLI and agent-device frequently stand in as stateful fixtures.                                 | **KEEP** external boundaries for safety and crash recovery. **LOWER** pure input matrices and **SIMPLIFY** fixtures where no shared-resource behavior is under test.                                                              |
| Ticket and validation tooling (11 files) | Issue creation and resume, read-back, start/finish, sandbox handoff, pruning, changed validation and shipping, both formatting rules and Markdown links. Real Git disposable repos, CLI exit/output and fake pnpm, formatter or GitHub boundaries. | **KEEP** partial failure, untouched foreign worktree, broken link, trust checks and a real shipping attempt to a local remote. **LOWER** repeated parser-only invocations if trace time warrants it.                              |
| Native release configuration (1 file)    | Generated Gradle, rules and merged manifest policy, shell command gates, certificate formats and final APK permission policy.                                                                                                                      | **CONSOLIDATE** clean Expo prebuild. **KEEP** final artifact assurance because build-time merging can change the signatures or permissions checked at prebuild.                                                                   |
| Native Jest compatibility (1 file)       | MMKV through theme preference plus health, file, notifications and telemetry test-double loading.                                                                                                                                                  | **SIMPLIFY** probe when the associated app tests exercise the same mocks. Keep any unique mocked setup coverage until mapped. FileSystem legacy `getInfoAsync` gives no evidence for modern File/Paths.                           |
| Android module JVM (6 files)             | Updater transition and callback order, confirmed version reconciliation, stale sessions, cancellation, integrity and sanitized diagnostics. Exact alarm API-level classification and failure policy.                                               | **KEEP** cheap local cases with distinct externally visible outcomes. SDK, prebuild and Gradle dominate the lane's pipeline cost. JVM assertions cannot verify actual Android delivery, installer relaunch or lifecycle ordering. |
| Static and device                        | TypeScript label union, ESLint AST rules, Knip entry/usage analysis, device recipe, actual signed release.                                                                                                                                         | **KEEP** negative type assertion for the icon label and runtime accessibility assertion for busy/label changes. Use real lint integration for rule wiring, then pure fixtures for equivalent matcher permutations.                |

[DB harness](../../tests/support/db.ts) ·
[SQLite adapter](../../tests/support/sqlite-adapter.ts) ·
[App compatibility probes](../../tests/compat/app) ·
[Type assertion](../../tests/types/button.tsx) ·
[Device architecture](../adr/0008-device-stack-architecture.md) ·
[Verification conventions](../verification.md#writing-tests).

## 3. Redundant, low-value and expensive cases

**REMOVE — Synthetic Router probe.** `tests/compat/app/router.test.tsx` creates
two invented routes and uses `renderRouter`, `getPathname` and
`expo-router/testing-library`. A repository search found it is the sole caller.
It protects a real upgrade contract for test infrastructure that has no other
consumer. A mismatch in LiftLog's routes, parameters, back stack or sheet entry
points can pass it. Its 10.181 s elapsed in matching cold CI and 12.5 s in the
historical mixed run make it an outsized use of worker time. Removing it gives up
an early warning for the synthetic helper, with low likelihood of affecting
production. For routing changes, keep the existing device recipe's actual
entry-point and Back proof. Publish independently of the affected-test selector,
and verify that a repository search still finds no remaining caller.
[Router probe before removal](https://github.com/BraveHeart-tex/Liftlog/blob/6f44b341600db9bf7ead039250be00bd71062339/tests/compat/app/router.test.tsx) ·
[Initial compatibility contract #137](https://github.com/BraveHeart-tex/Liftlog/issues/137) ·
[Migration findings #156](https://github.com/BraveHeart-tex/Liftlog/issues/156) ·
[Device route map](../verification.md#route-map).

**REMOVE / CONSOLIDATE — Cheap duplicate data paths.** The second case in
`progress.repository.test.ts` supplies a fabricated limit-plus-one result and
slices it in the test. The public query in `progress.repository.db.test.ts`
already passes real rows through the mapper, checks ordering and the extra
workout, and verifies that its sets were not loaded. Keep the other unit case
for duplicate exercises, progression-only and null-set mapping. In
`steps.repository.db.test.ts`, fold the standalone nonempty insert and overwrite
success assertions into the mixed bulk case, carrying over exact fields and
synchronization metadata. Keep empty results, the 999-variable boundary and late
write rollback as independent failure mechanisms. Replacement preserves the
unique behaviors with one fewer synthetic case and fewer migrated DB setups.
Likelihood of mapping or upsert mistakes is medium and impact is medium. Time
savings are unmeasured and likely small. Do these with related repository work.
[Progress unit](../../tests/features/progress/progress.repository.test.ts) ·
[Progress SQLite](../../tests/features/progress/progress.repository.db.test.ts) ·
[Steps SQLite](../../tests/features/steps/steps.repository.db.test.ts).

**CONSOLIDATE — Use one production-input Android prebuild.** At
`tests/native/android-release-config.test.ts:290–429`, the synthetic config
prebuild checks generated signing apply, Gradle task rules and notifications
ProGuard. A separate copy of actual inputs checks generated manifest permissions.
In two matched temporary pairs, the real-app fixture also produced all three
signing and ProGuard artifacts with the existing assertions. The synthetic
prebuild took 0.522 and 0.468 s versus 3.589 and 3.300 s for production prebuild.
Retain the inexpensive plugin idempotence and secret-free assertions and the
final APK shell gates. The remaining prebuild additionally catches accidental
removal of an app-config plugin registration. It gives up dry-run coverage of
a small independently configured app, which has no production consumer.
Wrong generated permissions or signing config have high release impact and
moderate likelihood after dependency or plugin edits. One fixture and one fewer
Expo invocation are observed savings, with whole-lane impact still to measure.
[Native release suite](../../tests/native/android-release-config.test.ts) ·
[Generated manifest #147](https://github.com/BraveHeart-tex/Liftlog/issues/147) ·
[Final APK #148](https://github.com/BraveHeart-tex/Liftlog/issues/148).

**SIMPLIFY — Keep product behavior as the assertion surface.** Retain the
rendered Set form tests for drafts, copy, confirmation and unmount because the
utility tables cannot detect broken screen wiring. Scope brittle expectations to
user-visible output or formal contracts. The typography filesystem scan and
compiled CSS checks have distinct purposes. If a repository lint rule eventually
enforces the same source rule across the same paths, retire the duplicate scan
after parity. The native-mock probe can lose legacy FileSystem or mock-return
smokes only once a real dependent test exercises the same boundary, or when no
consumer relies on it. TypeScript already guards shape and exhaustiveness where
encoded, such as the icon-only Button label. It cannot guard stored data, tool
exit status, generated files or a runtime accessibility state. Keep small pure
tables for boundaries and state distinctions. Avoid broad property generation
unless a real invariant and representative minimum examples have been identified.
[Set form](../../tests/features/workouts/set-entry/components/set-form/set-form.test.tsx) ·
[Typography](../../tests/components/ui/typography-weight.test.ts) ·
[Native Jest compatibility](../../tests/compat/native/native-modules.test.ts) ·
[Button runtime](../../tests/components/ui/button.test.tsx).

## 4. Cheaper tooling coverage

**LOWER — #212 should reduce real discovery runs before shrinking the fixture.**
The suite uses 11 build-key scenarios, eight real fingerprints and one assertion
pinning the harness count. Build key assembly and Expo source discovery are
different contracts. Keep the CLI JSON shape and independent JDK, user Gradle
properties and environment contribution checks with a stable injected Expo hash.
For the provider contract, begin with three runs using actual LiftLog inputs.

1. Baseline checks targeted, non-null hashed source identities for Expo config,
   the signing config plugin, copied Gradle directory and both local Android
   modules. Keep assertions on the specific source contribution rather than
   pinning Expo's complete source list.
2. A variant modifies JS and package scripts and adds generated Android files
   together. Require identical fingerprint, with equal hashed contributions.
   An ignored generated folder can still appear in Expo's list with a null
   hash. Require the corresponding CLI key to stay stable when needed to
   establish the production wiring.
3. A second variant changes distinct native classes in one run. Require each
   of their source hashes to change, and require aggregate key invalidation.
   A single assertion that the aggregate changed could hide an omission in
   any one class. Keep separate perturbations for Expo upgrades or for source
   types that cannot be distinguished reliably by the public API.

In disposable copies of the tracked checkout, the combined excluded edits
preserved the hash. Removing the skips and ignore rules in a fresh process
changed it. The combined native edits changed four named contributions
(`expoConfig`, signing plugin, copied Gradle and the updater Android source
directory). A separate copied-Gradle-only edit changed only that directory's
signature, and removing `extraSources` removed that row. Individual direct
provider runs took about 1.4–1.7 s. An exploratory same-process edit to the config
produced a false negative because Expo loads it through Node's module cache.
The successful fault probe used a fresh process for each config revision.
Treat a hard-coded call count as a budget or trace, with product assertions
on behavior. A mini checkout adds a second source-discovery contract to maintain. Defer it
until an actual-input case demonstrably needs a separate fixture. Stale native cache hits can affect every subsequent device check.
Loss of confidence is limited if each positive contribution is independently
asserted and representative invalidation still crosses the real CLI.
[#212](https://github.com/BraveHeart-tex/Liftlog/issues/212) ·
[Current scenarios](../../tests/tooling/device-stack-build-key.test.ts) ·
[Production config](../../fingerprint.config.js) ·
[Build key contract](../adr/0008-device-stack-architecture.md#dev-build-key).

**LOWER — #211 should start with host CLI matrices.** Static counts find 164
CLI invocations in the selected loops across the device and host-command tests:
35 allowed device commands, 68 target-flag spellings, 15 device refusals, nine
device-open refusals, seven host-open refusals and 30 adb forms. These loops
also start leases whose only role is to get to pure validation. Move the
independent input tables to in-process testing of the real validation and
argument-building logic. Verify both split and equals flag forms without deriving
expected inputs from the production allowlist. Retain a representative real
CLI for permitted forwarding, rejection with no external call, process exit and
stderr, environment filtering, explicit device serial and actual inherited
stdio. Keep a lease lifecycle check and distinct open, Metro, CDP and adb
argument transformations. Preserve real HTTP authentication, denial and
no side effects, target and credential isolation, command delegation, ref scope,
shutdown and policy cleanup. The broker's HTTP-only invalid matrices are much
cheaper and can remain unless their own cost warrants moving more. Failure
impact is high for a misrouted command. Moving parser-only permutations gives
up full subprocess coverage for each spelling, restored by a documented mapping
from each behavior to the existing pure or representative real assertion.
Measure selected CLI counts and one matched full tooling comparison before
changing the default boundaries. No issue beyond #211 is needed for that move.
[#211](https://github.com/BraveHeart-tex/Liftlog/issues/211) ·
[Device CLI tests](../../tests/tooling/device-stack-device.test.ts) ·
[Host CLI tests](../../tests/tooling/device-stack-host-commands.test.ts) ·
[Broker tests](../../tests/tooling/device-stack-broker.test.ts).

**KEEP / SIMPLIFY — Keep OS evidence and remove incidental setup.** The prior
trace recorded 1,770 real `ps` calls (8.28 s cumulative) and 811 Git calls
(2.56 s cumulative). Process start time, command identity, process group and
the last check before a signal are real safety properties. Keep a stock linked
worktree, a removed worktree, concurrent acquire/GC, stale/replaced locks,
a foreign lock holder/port, process group teardown, broker shutdown, and
detached build reuse and failure recovery. Keep the harness's unmarked-child
reap regression and #207's fake dispatch regression. Reduce the number of
process integrations that need full Git and lease fixtures first. Use independent
temporary filesystem state and reuse immutable fixtures where safe. Sharing a
running lease across unrelated tests makes claims about empty state and cleanup
order-dependent. Reprofile after #211 before optimizing the harness or batching
process inspections. The existing trace attributes calls to command families. A stale identity cache across a destructive action would
trade away a high-impact guarantee. No standalone process or Git rewrite is
justified yet.
[Trace](tooling-test-performance.md#ranked-performance-findings) ·
[Harness](../../tests/tooling/device-stack-harness.ts) ·
[Lock tests](../../tests/tooling/device-stack-lock.test.ts) ·
[GC tests](../../tests/tooling/device-stack-gc.test.ts) ·
[Build cache tests](../../tests/tooling/device-stack-cache.test.ts).

**KEEP / LOWER — Timing and standards.** Replace sleeps used just to wait for
startup with explicit readiness, lock or exit barriers when one can observe
the intended state. Keep bounded observation windows when a delayed signal is the regression, such as when a foreign process must stay
alive after cleanup. The real three-second deep-link wait measures the intended
pacing but the sequential test misses contention. Retain a real-clock concurrent
case when fixing it and put ordinary elapsed-time arithmetic under a deterministic
clock if there is an existing seam. Keep the actual pnpm/Jest positional path
test from #207. The selector tests use fake pnpm and cannot catch a broken
launcher. ESLint's actual flat-config selection and rule wiring can justify one
case per distinct override. Any additional matcher permutations can use the
lowest available rule boundary if they enter the same configuration.
[Host commands](../../tests/tooling/device-stack-host-commands.test.ts) ·
[Launcher contract](../../tests/tooling/test-scripts.test.ts) ·
[ESLint contract](../../tests/tooling/conditional-active-lint.test.ts).

## 5. Coverage gaps and experimental evidence

All new probes used disposable local copies or isolated temporary fixtures.
No fault or test implementation from an experiment is part of this audit
change. Risk ratings distinguish measured failures from branches that need a
regression proof.

| Classification | Concrete gap, evidence and existing coverage                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Proposed proof, confidence and dependencies                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **ADD**        | **Restore a large Backup and roll back a late failure.** A valid Backup with 150 Sets hit the adapter's simulated Android 999-variable cap. `replaceBackupData` uses unchunked bulk inserts. A real SQLite trigger at settings insertion retained prior rows, personal records and cached steps with the current transaction. Removing only that transaction left the three existing repository cases green and made the new test lose the prior workout and related data. The existing invalid-preference case fails before any write. Larger histories are reachable. Failed restore or partial data loss is high impact. | Use existing SQLite write chunking and real migrated DB tests for a round trip above the bound and a late rollback. Verify original User-owned data, preferences, records and cached steps on failure, and restored data and derived records on success. No migration or device dependency for the DB proof. The adapter result is a compatibility regression under a simulated bound.                                                                                                                                                                    |
| **ADD**        | **Save an Active workout exercise draft safely.** Staged-name and catalog cases already exercise both public draft saves in the Exercises DB file. They do not test a competing persisted edit, retained existing Workout exercise and Set IDs on reorder, or a late child-write rollback. History draft and completion tests call different paths. A conflicting edit is plausible and losing a logged Set is high impact.                                                                                                                                                                                                 | Use one real SQLite proof per outcome at `saveActiveWorkoutExerciseDraft`: stale baseline rejects without writing, reorder keeps retained data, and a trigger after staging proves all writes roll back. Use existing fixtures and keep history and template proofs. No schema or UI change needed for these proofs.                                                                                                                                                                                                                                      |
| **ADD**        | **Concurrent deep-link guard.** One real CLI open followed by two concurrent real CLI opens recorded gaps of 3,007 ms and 0 ms at fake adb. All commands succeeded. The three-second sequential assertion passes when calls do not race. The read, wait and write in `openLink` are outside a shared critical section. Parallel automation makes this reachable. Too-close opens can drop the app into the dev launcher.                                                                                                                                                                                                    | Serialize the pacing contract for a single lease, recheck lease ownership before forwarding after a wait, and preserve parallel progress for independent leases. Retain real PIDs, timing and serial evidence through the existing fake adb. Separate scope from #211 argument validation.                                                                                                                                                                                                                                                                |
| **REPLACE**    | **Android exact alarm SDK dispatch.** Inverting the real module's pre-S guard left the source-token native Jest test green. It matched the correct helper token in another file. The existing JVM tests cover access mapping and settings intent data, and the app fallback proves behavior with an older module. Neither verifies the actual invocation gate. A wrong branch can call an unavailable API or fail to open alarm settings.                                                                                                                                                                                   | Verify the actual decision with JVM behavior and a lazy fake S+ API/settings boundary that fails when inverted. Preserve generated manifest policy. Use the Android pre-S and S+ device/release checks for actual API dispatch and app package targeting when changing the bridge. Avoid reflection or source-token pattern assertions.                                                                                                                                                                                                                   |
| **ADD**        | **Revalidate when a non-overlapping rebase changes test inputs.** In disposable real Git repos, the issue commit imported a dependency changed upstream in a disjoint path. The prior validation passed, the rebased behavior failed and `ship-issue.mjs` still advanced the local remote. A README-only rebase correctly reused validation. A separate pre-push fault advancing the bare remote proved force-with-lease rejects the race. Replacing it with force in the disposable copy lost the competing commit. #200 proves issue-path overlap and ordinary disjoint reuse.                                            | Extend the guard for upstream changes that can change applicable checks, conservatively covering dependency and shared config changes. Keep reuse for unrelated changes such as README edits on code issues. Cover dependency drift and the real remote-advance race with the existing disposable Git fixture. Establish the applicability rule explicitly so it adds a final gate only when the prior evidence can be invalidated. Independent of Jest selection in #209.                                                                                |
| **ADD**        | **Steps synchronization ordering.** Existing Steps tests prove writing results, local day windows and rollback. They do not cover `syncAndSaveStepDays` coalescing in-flight work, a full-history request queued behind a failed refresh or cleanup before the next request. Two view/lifecycle entries can overlap. The plausible failure is stale or incomplete imported cache.                                                                                                                                                                                                                                           | Use controlled promises at the Health Connect boundary and verify the initial request retries, successful work is saved once and failure leaves the next request available. The adjacent service also needs targeted permission-to-window and bucket mapping cases if its contract changes. A real Android Health Connect check owns permission dialogs and provider aggregation. Prioritize behind user-owned data and device ownership.                                                                                                                 |
| **KEEP / ADD** | **Startup, live reads and release recovery.** Initialization tests catch foreign-key and incompatible draft cleanup regressions. Live hook tests exercise table-filtered changes, remount/disable inputs and error reporting with real queries and an event double. The updater has extensive JS/JVM failure and reconciliation checks. node:sqlite has no proof of Expo bridge event delivery or platform database reopen, and synthetic PackageInstaller tests have no proof of actual relaunch.                                                                                                                          | Keep existing logical proofs. For an initialization, store or OS lifecycle change, prove failure/reopen or relaunch through the owner boundary and data integrity after restart. Initialization tests replay migration calls separately from the live Database provider. If replace-all service orchestration changes, exercise failure during Safety backup promotion or theme write at its injected ports and verify the compensating restoration. Reuse #109, #85 and #97 for device paths rather than adding duplicate automated assertions of fakes. |

[Backup repository](../../src/features/backup/backup.repository.ts) ·
[Backup DB tests](../../tests/features/backup/backup.repository.db.test.ts) ·
[Active workout draft write](../../src/features/workouts/shared/workout.repository.ts) ·
[Staged Exercise tests](../../tests/features/exercises/exercise.repository.db.test.ts) ·
[Exact alarm module](../../modules/liftlog-exact-alarm) ·
[Device CLI](../../scripts/device-stack.mjs) ·
[Database provider](../../src/providers/database-provider.tsx) ·
[Backup orchestration](../../src/features/backup/backup.service.ts) ·
[Steps sync](../../src/features/steps/steps-sync.service.ts) ·
[Health Connect adapter](../../src/features/steps/health-connect.service.ts) ·
[Shipping guard](../../scripts/ship-issue.mjs) ·
[Overlap guard #200](https://github.com/BraveHeart-tex/Liftlog/issues/200).

## 6. Target architecture and agent verification

| Boundary                        | Minimum sufficient proof                                                                                                                                                                                                                                                                                                                             |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pure product policy             | Plain Jest for domain calculations, date and time boundaries, type and state distinctions, and workflow decisions. Use small named parameterized tables with independent expected results. Fake the clock, random input or dependency result where the product logic owns the decision.                                                              |
| Rendered wiring                 | One representative visible or accessible interaction per behavior the component owns. Keep separate high-risk edges such as cancel, stale callback, unmount or Android Back. Use devices for styles, keyboard, focus, sheets, gestures and app startup.                                                                                              |
| SQLite                          | Use real migrated SQLite and test outcomes through repositories. Keep a deliberately older schema for migrations, exact limit and rollback proofs for bulk writes and representative live-query reads. Use trigger faults for transactional rollback. Use actual Expo SQLite on device for bridge, filesystem, data upgrades and restart if touched. |
| JavaScript-to-native and config | Verify argument/result normalization with deterministic module doubles. Keep one real Expo prebuild for production config and separate final signed artifact validation. Use JVM tests on the native transition and invocation decisions, and device or release checks for OS behavior.                                                              |
| Tooling unit and contract       | In-process pure validation and command construction. Keep fake external executables where tool behavior is outside the contract, with representative real argv, stdin/stdout and exit/stderr checks.                                                                                                                                                 |
| Tooling integration             | Use actual processes, locks, signals, files, Git and HTTP for ownership, concurrency, cleanup, and failure recovery. Include one real scenario per distinct failure mechanism and protected side effect. Inject rare failures with disposable directories, bare remotes and independent worktrees.                                                   |
| Compatibility and static        | Maintain a compatibility probe only while it protects a used test or build integration. Use TypeScript for statically encoded shape and exhaustive options, existing ESLint rules for source constraints and Knip for project-wide usage. Generated artifact invariants still need execution.                                                        |

### Agent scopes

| Change                             | Iteration                                                                                                                                           | Final evidence                                                                                                                                                                                                                                               |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Localized pure behavior            | Run the single relevant case while reproducing, then the owning app file.                                                                           | Run `validate:changed --base <sha>` once after review. Names and counts in selector output should match the expected scope.                                                                                                                                  |
| Shared logic, config or dependency | Run the closest affected files. Explicitly add a user if module discovery misses a dynamic or native edge.                                          | Allow full fallback for the affected project on shared or ambiguous input. Use `--full` when the affected project's cross-feature risk justifies it. Use Knip when changing exports, entry points, dependencies or deleting files.                           |
| UI                                 | Use an existing component case for an interaction regression. Use the one affected route and device proof for purely visual or platform behavior.   | Use selected Jest for changed wiring and one recorded device observation of the changed flow. Shorten device sessions and release the lease on completion.                                                                                                   |
| Data, persistence or recovery      | Run affected `.db.test.ts` files against migrated SQLite. For a multi-table write, force one failure after a write that would otherwise commit.     | Add migration and dependent DB suites when schema or common data helpers change. Add device restart or upgrade evidence for Expo SQLite, file storage, cross-platform migration or event delivery when affected.                                             |
| Native                             | Use scoped native Jest or a module-specific JVM task when the app prebuild is already appropriate.                                                  | Use real prebuild when config/plugins or generated output are affected, JVM tests for Kotlin, and a fresh native build and device proof for affected OS APIs. Signed release artifact checks remain in release preflight or with the maintainer as required. |
| Tooling                            | Run affected file paths explicitly for scripts spawned by path, shell helpers and input fixtures. Use one real affected safety or failure scenario. | Use full tooling for shared harness or uncertain dependencies. Capture timing or child counts only for changes with a throughput goal. Keep focused policies independent of CPU-heavy emulator work.                                                         |
| Shipping                           | Review and apply all fixes before the final gate.                                                                                                   | Reuse the exact validated patch through the guarded shipping command. Revalidate if the issue patch, relevant inputs or environment change. Keep remote ref guard and one evidence comment.                                                                  |

The shipped #209 selector combines related imports and filesystem/CLI mappings.
It considers both sides of renames and does full project fallback for ambiguous
inputs. Jest cannot discover a child command, file read, runtime plugin registry
or Gradle project from imports alone. When adding a dependency to such a suite,
review the explicit map and CI filters together. Current main pays a list-tests
startup on broad and related selection. App and native discovery can both run on
a source edit even if native finds no cases. Profile this cost on a realistic
small change before adding another selection layer. Typography's recursive
source scan explains why app edits select that file even when there is no import
edge. A pure deletion can also leave the TypeScript and lint stages unselected if
there are no remaining code paths in the changed-file set, while the selector
still sees the removed path for Jest. Keep whole-project CI types and assess
deletion risk when the static gate is next changed. An isolated image input to production prebuild
also falls outside the current native selector. Review the local map when
changing the native fixture or its inputs.
[#209 evidence](https://github.com/BraveHeart-tex/Liftlog/issues/209) ·
[Selector and mappings](../../scripts/validate-changed.mjs) ·
[Shipping guard](../../scripts/ship-issue.mjs) ·
[Issue implementation workflow](../../.agents/skills/implement-issue/SKILL.md).

The automated agent formatter, Husky staged formatter and final check all
participate in editing or validation. Fix formatting during iteration when the
hook covers the changed file, then rely on the final check. Avoid rerunning the
same lint, types or full test set immediately before that gate. Where possible,
run workers or Gradle only for the applicable project. Multiple worktrees can
create separate Jest worker pools plus Metro and Gradle processes. Measure
elapsed time and process load when changing worker counts. The existing
two-worker trace slowed a single full tooling run, so there is no evidence for
a universal lower worker cap. Use a bounded worker count when multiple heavy
checks cannot be staggered, and preserve ADR-0008's emulator and build locks.
Use the gate's summary and read the failing stage's log instead of repeating the
same run for output.
[Agent hook](../../.codex/hooks.json) ·
[Staged hook](../../.husky/pre-commit) ·
[Validation rules](../../AGENTS.md#validation) ·
[Device capacity](../verification.md#capacity).

### CI and release

**REPLACE — Route repo-wide link checking to a cheap quality check.** The
tooling workflow selects the entire CPU-heavy project for any Markdown edit.
The one case that scans actual Markdown calls `trackedMarkdown` and
`findBrokenLinks`. The existing functions ran directly in 0.040–0.054 s in
three local samples. Run the same repo-wide proof as a dependency-free quality
check on push and pull request, and keep parser fixtures in tooling. Use
existing job coverage so document-only changes do not start device-stack
fixtures. Check additions and renames, including non-Markdown targets linked by
unchanged docs. A simple whole-tree pass in quality handles inbound references.
Preserve full tooling for relevant changes and release. This is separate from
#209's local Markdown-only prettier behavior. Broken agent links have direct
workflow impact and can arise during routine organization.
[Tooling CI](../../.github/workflows/ci-tooling.yml) ·
[Quality CI](../../.github/workflows/ci.yml) ·
[Link checker](../../scripts/doc-links.mjs) ·
[Links tests](../../tests/tooling/doc-links.test.ts).

**ADD — Repair path filter drift.** The native workflow omits its own
`tests/compat/native/**` directory, shared native mocks, the Babel plugins
referenced by `babel.config.js` and app config's image inputs used in real
prebuild. Its compatibility case also imports theme preference source. The
Kotlin job reads `.nvmrc` without watching it. A native fixture change or
Node-version update can skip its owning job. The app project does not run
native compatibility files. Align pull request and main filters with actual
inputs and test representative path cases. Keep each shared fallback broad
where unknown influences are real. Reconcile asset paths with the production prebuild's actual fixture. The
all-workflows globs also ran native and Kotlin at `4a09820`, which changed only
the tooling workflow among workflow files. Scope future trigger reductions to
the workflows that can change a job's behavior. #209 excluded CI filters.
[Native CI](../../.github/workflows/ci-native.yml) ·
[Kotlin CI](../../.github/workflows/ci-kotlin.yml) ·
[Babel setup](../../babel.config.js) ·
[Reusable jobs](../../.github/workflows/test.yml).

Keep broad app CI for code and shared inputs, path-triggered native/tooling/Kotlin
checks and the full preflight on a release tag. Today the app job also runs on
Markdown-only PRs and pushes to main. Consider a docs-only fast path after the
link check is in place, with stable required-check behavior. Most issues land
directly on main, so PR and main app runs mainly overlap for PR-based work. CI and release
do some identical static checks and repeated setup. The release workflow
also validates tag identity and the signed artifact, and can execute on a
different runner state. Skipping a repeat requires trust in the exact commit,
workflow inputs, job success and artifact identity. Keep pins, stage summaries and release gates until a reusable result can
be tied to those conditions.
[App CI](../../.github/workflows/ci.yml) ·
[Release workflow](../../.github/workflows/release-android.yml).

## 7. Prioritized implementation roadmap

| Order | Action                                                                                                                    | Ownership and dependencies                                                                                                                                                                                                                                                                                                                                                                  |
| ----- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | Cover and fix failure of large Backup restoration and late rollback.                                                      | [#213](https://github.com/BraveHeart-tex/Liftlog/issues/213). Reuse real SQLite, current write chunking and the current Backup format. Check foreign-key order across chunks and bound the lookup and delete in personal record rebuilding.                                                                                                                                                 |
| 2     | Preserve Active workout draft state, concurrent deep-link pacing, shipping guard and Android exact alarm behavior.        | [Active workout #214](https://github.com/BraveHeart-tex/Liftlog/issues/214), [deep links #215](https://github.com/BraveHeart-tex/Liftlog/issues/215), [shipping #216](https://github.com/BraveHeart-tex/Liftlog/issues/216) and [exact alarm #217](https://github.com/BraveHeart-tex/Liftlog/issues/217). Shipping builds on #200 and #209. Native dispatch uses the device/release recipe. |
| 3     | Reduce Expo and host CLI invocation counts.                                                                               | Adjust #212 to exercise real inputs with independent source-signature contracts, then prototype and measure #211's highest-volume host matrices. Either can ship independently. Reprofile `ps` and Git after the latter.                                                                                                                                                                    |
| 4     | Retire the unused Router probe, consolidate prebuild, and narrow Markdown CI while fixing missing native/Kotlin triggers. | [Router #218](https://github.com/BraveHeart-tex/Liftlog/issues/218), [prebuild #219](https://github.com/BraveHeart-tex/Liftlog/issues/219), [Markdown CI #220](https://github.com/BraveHeart-tex/Liftlog/issues/220) and [native CI #221](https://github.com/BraveHeart-tex/Liftlog/issues/221). Compare same-host measurements when they answer the implementation decision.               |
| 5     | Make incremental app-data test cleanups and cover Steps sync when its code is next touched.                               | Progress and Steps overlap removals are small and can accompany changes to their owner suites. Steps sync proof uses the existing Health Connect double or an injected promise seam and can be scheduled independently.                                                                                                                                                                     |

No new harness framework, test runner or persistent validation cache is needed.
The safer order is to strengthen missing high-impact proofs independently while
reducing established overhead at existing entry points.

## 8. Performance and maintenance estimate

| Change                  | Measured or counted                                                                                                     | Projected benefit and constraint                                                                                                                                                                                                                         |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Expo discovery          | Eight real runs cost 10.98 s in the prior isolated suite. Direct audit probes took 1.4–1.7 s each.                      | Three runs would remove five discovery calls, about 15 child calls at the previous two autolinking and one config loader per run. Do not subtract five direct-run durations from suite wall time because the current fixture runs requests concurrently. |
| Host CLI matrices       | 164 direct invocations counted in selected bodies.                                                                      | Representative full CLI routes and acknowledgements still run. Each lowered permutation saves one CLI launch and may avoid a full lease startup. Profile process, Git and wall savings after narrowing.                                                  |
| Native prebuild         | Two matched pairs confirmed production fixture parity. The synthetic command took 0.468–0.522 s locally.                | One fewer full prebuild and less fixture maintenance per native suite run. Reduce future fixture drift by using production app config. Local timing is not a CI wall estimate.                                                                           |
| Router probe            | 10.181 s matching CI, 12.306 s in a focused local cold test and 12.5 s in #156.                                         | One cold renderRouter import and transform path avoided. Actual wall benefit depends on worker scheduling and warm transform caches.                                                                                                                     |
| Markdown CI             | Existing checker ran in 0.040–0.054 s locally. Matching tooling CI reported 41.132 s of Jest for all tooling.           | Each docs-only change can avoid the tooling worker pool and its dedicated job setup. Moving only the link check preserves the product proof at the edge where it is needed.                                                                              |
| App DB cleanup and gaps | Repeated setup removed and two measured gaps exposed.                                                                   | Small unmeasured execution savings from cleanup. New real SQL cases intentionally add work to catch high-impact data loss.                                                                                                                               |
| Verification discipline | #209 removes full app runs for unrelated changed code in the final gate. No matched post-#209 wall benchmark was taken. | One final gate per stable patch and fewer redundant Jest, Gradle and emulator invocations lower cumulative wall time and failure investigation. Per-run savings depend on changed paths, caches and concurrent agents.                                   |

## 9. Limitations and unresolved questions

- Historical CI times come from particular runners and load. The previous tooling
  trace measures child durations cumulatively. The audit did not repeat entire
  suites or extrapolate combined speedup from isolated measurements.
- Local probes used Linux and Node 22.23.5 with the locked Expo and Jest packages.
  The prior tooling trace and the CI workflow used the pinned Node 22.15.0.
  Repeat matched throughput measurements and confirm process inspection behavior
  on the macOS device host before changing OS or concurrency boundaries.
- JVM coverage is based on source annotations and the nearest successful
  predecessor. The same-revision Maven fetch failed. The audit did not run an
  emulator, device, signed release, Google Drive or Health Connect provider.
- A native source hash identifies a contribution under pinned Expo. Future
  Expo versions can change source names or hash semantics. #212 needs evidence
  for each class before individual cases can be retired.
- Git paths and Jest import discovery do not infer every external dependency. Keep explicit
  selection and a broad fallback when needed. A future round of profiling
  should attribute the remaining `ps` and Git calls to case families before
  changing production process handling.
- The audit inspected known failure paths and tested selected hypotheses.
  Coverage gaps outside the reviewed contracts can still exist.
