# Device stack

Read this when a `pnpm run device:stack` command refuses or fails, or before changing
the device stack. The steps of a device check are the [recipe](verification.md#recipe);
the reasons behind the design are [ADR-0008](adr/0008-device-stack-architecture.md).

## Commands

Run agent-device through `pnpm run device:stack device <command> [args]`: it adds the
lease's platform, serial, session and an empty explicit config (plus the slot Metro for
`open`, `metro reload` and `cdp target list|select`), strips `AGENT_DEVICE_*` variables,
and refuses commands outside its allowlist, `close --shutdown`, `--`, and any flag that
selects a device, app, session, Metro, config, daemon or remote endpoint, in both
`--flag value` and `--flag=value` spellings. `open` takes only the app package and
`liftlog://` app links, not dev-client links. Without a ready lease it exits with
`NO_LEASE`. It guards against misuse and is not a security boundary
([ADR-0009](adr/0009-sandboxed-agents-reach-device-stacks-through-a-lease-broker.md)).

Run adb through `pnpm run device:stack adb <subcommand> [args]`: it runs only `shell`,
`exec-out` and `pull` on the lease's serial, and refuses device selection, install,
root, reboot, port forwarding, `emu` and server commands, plus `reboot`, `su`,
`setprop`, `svc power` and package install or uninstall inside `shell` and `exec-out`.
It is host-only.

`pnpm run device:stack sql "<query>"` pulls `workout.db`, its WAL and shared-memory file
from the lease's emulator into `.device-stack/db/`, runs the query with `sqlite3
-readonly` there and prints the rows, including rows still in the WAL; it is host-only
and exits with `NO_LEASE` without a ready lease.

A check of press, transition or other motion runs `pnpm run device:stack motion on`
first: the template turns animations off, which Reanimated reads as reduced motion.
`motion on|off` sets the three animation scales to `1` or `0` on the lease's emulator
and reopens the app on the lease's Metro, so the app reads the new preference.

A check of a pressed state runs `pnpm run device:stack capture-press <label>`: it finds
the one hittable control with that accessibility label in `device snapshot -i --json`,
screenshots it at rest, holds it 300 ms (under the 500 ms long press) and screenshots it
mid-press, all on the lease's serial. In one ImageMagick pass it crops both screenshots
to the control's bounds and prints, with both paths under `.device-stack/screenshots/`:
`stacked`, the rest crop over the pressed crop, attachable as evidence as is; the
control's rest and pressed widths in px and their `ratio`; and `diffPixels`, the pixels
differing between the crops at the width trim's 6% fuzz. A capture with `ratio` 1 and
`diffPixels` 0 adds `unchanged: true`, still exiting 0: neither size nor pixels changed,
so the press may not have registered. A dim without scale reads `ratio` 1 with nonzero
`diffPixels`. The hold ends as a tap, so the control's press action runs afterwards. It
refuses a label matching no control or several, and fails without ImageMagick: install
it on the host (`brew install imagemagick`) so `magick` is on PATH.

A swipe inside one element, such as a picker wheel, runs `pnpm run device:stack swipe
<@ref> up|down|left|right <percent>`: it reads the ref's bounds from the session's last
snapshot, refuses with `REFUSED` when a fresh `device snapshot -i --json` no longer
shows the same element under that ref, and swipes through the element's center over
`<percent>` (1 to 90) of its height or width, so both endpoints stay inside it. The
fresh snapshot is the stale-ref check because agent-device (0.21.28) `get attrs @ref
--json` answers with the element's `rect` from the session's last snapshot, even after
the UI changes. Refs stay stable across fresh `snapshot -i --json` calls while the UI is
unchanged, and an unknown ref fails with `reason: ref_not_found`.

## Template and builds

Create the harness AVD and its clean template snapshot (no app, animations off) once
with `pnpm run device:stack template`; `template --recreate` rebuilds the snapshot and
refuses while any lease is live. Each lease boots a read-only instance of the template
on its slot's ports, so a new lease starts with fresh app data. `start` never calls
`liftlog_audit_34`, another emulator or a phone, even when one is the only device online
([targeting invariants](adr/0008-device-stack-architecture.md#targeting-invariants)).

`start` installs the dev build matching the checkout's dev build key from the dev build
cache, only when the installed build differs; on a miss it builds it first from a
freshly regenerated `android/` (log: `.device-stack/build.log`), so native changes need
no separate build. `pnpm run device:stack build` fills the cache without starting;
`--no-build` fails a miss with `BUILD_MISSING`, and a failed build exits with
`BUILD_FAILED` and the log path. Never install with `pnpm run android`: it targets the
first listed device and starts its own Metro. `--fresh` on a running lease clears its
app data and reopens the app, so the dev seed runs again (new random IDs); it retries a
reopen that times out on the agent-device daemon once, and the lease stays ready when
the reopen fails.

## Leases

`status` reports each recorded process `running` only while its PID, start time and argv
still match ([ownership
evidence](adr/0008-device-stack-architecture.md#ownership-evidence)). `start` leases an
emulator slot first and fails with `CAPACITY`, naming the holders, when every slot is
taken; the limit is one unless `pnpm run device:stack limit 2` raises it in
`~/.liftlog-device-stack/config.json` (keeping the file's other keys), and
`DEVICE_STACK_LIMIT` can only lower it; `limit` alone prints the effective limit and its
source. The [capacity rule](#capacity) decides the default. Repeating `start` returns
the running lease. After a failed or killed `start`, the next `start` repairs the lease
and `stop` releases it; `LEASE_LOST` means another holder took the slot, so run `stop`
to clear the worktree's record. Before failing with `CAPACITY`, `start` reaps leases
whose owners are provably gone. `pnpm run device:stack list` shows every slot read-only;
`gc` reclaims abandoned leases, `gc --dry-run` prints each decision with its evidence
and changes nothing, and `gc --idle <minutes>` also reclaims live leases idle that long.
A lease whose ownership cannot be proven is reported as a conflict and left untouched
([reclaiming leases](adr/0008-device-stack-architecture.md#reclaiming-leases)).

- Coordination between worktrees follows
  [ADR-0008](adr/0008-device-stack-architecture.md):
  [coordination scopes](adr/0008-device-stack-architecture.md#coordination-scopes),
  [lease protocol](adr/0008-device-stack-architecture.md#lease-protocol),
  [reclaiming leases](adr/0008-device-stack-architecture.md#reclaiming-leases),
  [dev build key](adr/0008-device-stack-architecture.md#dev-build-key),
  [dev build cache](adr/0008-device-stack-architecture.md#dev-build-cache) and
  [emulator instances](adr/0008-device-stack-architecture.md#emulator-instances).
- Each lease runs its own Metro from its worktree on the slot's Metro port (`port` in
  `status`; 8090 for slot 0 and 8091 for slot 1, or `metroPorts` in the host config),
  so 8081 and the maintainer's Metro stay untouched. Its output goes to a fresh
  `.device-stack/metro.log` per lease, and the previous run's log moves to
  `.device-stack/metro.previous.log`. The dev client opens on that port through
  `10.0.2.2`, so `start` adds no `adb reverse`. A server the lease did not start on a
  slot's ports blocks that slot and is never signaled. A bundling error or redbox
  fails `start` at once with the last Metro log lines. When today's page does not
  appear, `start` relaunches the app once before it times out.
- `start` and `stop` print one line; add `--json` for the full result. `status` always
  prints the full state.

## Capacity

The default emulator limit is one. It rises to two only when every threshold holds with
two leases and a native build running together, and only with maintainer approval:

- memory pressure (`kern.memorystatus_vm_pressure_level`) never reaches critical
- swap used grows by less than 512 MB during the run
- `device snapshot -i` p95 stays within 1.5x the one-lease p95

Measure four scenarios on the host, one at a time from no leases: one lease, one lease
with a native build, two leases, and two leases with a native build. Each scenario
times `start --no-build` per lease from a warm dev build cache, then starts the build
(`gradlew app:assembleDebug --rerun-tasks --no-build-cache` from a prebuilt `android/`
in a separate worktree, so no lease's dev build key changes), while an agent per lease
alternates `open <route>` with a timed `device snapshot -i` until the build exits, at
least 30 times. A sampler records memory pressure, swap used, swapouts and per-process
RSS every 2 s.

Results on the maintainer's 16 GB M1 MacBook Air (harness AVD with 4 GB RAM), measured
for [#177](https://github.com/BraveHeart-tex/Liftlog/issues/177):

| Scenario          | Peak pressure | Swap growth | Swapouts | Snapshot median / p95 | `start`    |
| ----------------- | ------------- | ----------- | -------- | --------------------- | ---------- |
| One lease         | normal        | 0 MB        | 0        | 0.57 s / 0.97 s       | 57 s       |
| One lease, build  | warn          | 0 MB        | 0        | 2.79 s / 10.88 s      | 53 s       |
| Two leases        | warn          | 0 MB        | 0        | 0.89 s / 1.43 s       | 52 s, 67 s |
| Two leases, build | warn          | 2562 MB     | 246805   | 2.86 s / 8.54 s       | 46 s, 55 s |

Two leases with a build fail the swap (2562 MB) and latency (8.54 s against 1.46 s)
thresholds, so the default stays at one. Two leases alone fit within the thresholds, so
`pnpm run device:stack limit 2` suits sessions that run no native build, and
`limit 1` restores the default; a build makes even one lease's snapshots slow.
