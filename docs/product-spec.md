# Product spec

Target product for the LiftLog rebuild. Read this before designing or building any part of the new app. Decisions and their rationale (D1-D21) live in [decision 0002](decisions/0002-rebuild-liftlog-as-a-native-logbook.md); this doc states what to build. The current app does not yet follow it.

## Vision and positioning

LiftLog is a native logbook for a lifter who knows what they are doing. It opens to today's page, already filled with last time's sets, so repeating last time costs one tap per set and progressing costs one edit. It remembers everything and decides nothing: timers, finishing and template changes are always the lifter's action. Everything stays on the device.

Positioning: not a coach, not a program, not an analytics dashboard. A paper logbook's directness with what paper cannot do: reuse its own data, time rest and feel native.

## Design language

LiftLog has its own visual identity, not Material Design and not a copy of iOS (D21). Apple's first-party apps and Human Interface Guidelines are the reference for visual style, motion and interaction rules: restrained hierarchy, purposeful motion, immediate feedback, direct manipulation. Android system behavior still follows Android: back gesture, edge-to-edge layout, notifications and permissions.

## Persona and jobs to be done

**The lifter**: self-directed, experienced, trains hypertrophy and strength on repeated workouts with occasional spontaneous ones. Needs no demos, videos, instructions or coaching. Uses the app mid-workout, one-handed, between sets, with little attention to spare. Android.

| When                          | The lifter wants to                              | So that                                      |
| ----------------------------- | ------------------------------------------------ | -------------------------------------------- |
| Starting a workout            | see last time's numbers already in place         | they repeat or beat them without remembering |
| Finishing a set               | record it in one tap, or one edit if it changed  | they stay focused on lifting                 |
| Progressing                   | change the weight once for the whole exercise    | a progression day costs no extra work        |
| Resting                       | start a timer with the right duration in one tap | rest is timed only when they want it         |
| Changing their program        | update a template only when they decide          | one-off swaps never leak into next time      |
| Wondering if a lift is moving | read its history and see its shape over months   | stalls are visible early                     |
| Looking back                  | open any date's workout and edit it              | the logbook stays accurate                   |
| Changing phones               | export and import everything                     | their history is theirs                      |

## Principles

In priority order. When two conflict, the higher one wins.

1. **The user is in control.** The app prepares data and provides tools; it never acts on its own (D7).
2. **No hand-holding.** No instruction, coaching or prescription (D1).
3. **Same as last time costs almost nothing.** Copy forward; decisions carry, results don't (D2, D5).
4. **Native and refined.** First-party feel, never web-like (D8).
5. **Small rule sets.** A model that needs growing special cases is the wrong model (D4, D6).
6. **Local-first.** Offline, no account, portable data.

## Terms

Proposed for the [glossary](glossary.md) when the build starts.

- **Logbook**: the chronological run of workout pages; the app's primary structure.
- **Page**: one workout as it appears in the logbook. Two workouts on one day are two pages under that date.
- **Pending set**: a set on the page that is not yet confirmed; a plan, not a record.
- **Confirmed set**: a recorded set with a completion time.
- **Copy forward**: filling a workout's pending sets from the source workout (D2, D3).
- **Source workout**: for an exercise, its last workout from the same template, else its last workout anywhere.
- **Measure**: what an exercise records as its result: reps, time, or distance and time (D17).
- **Decision value** and **result value**: values set before a set (weight, distance) carry forward; values a set produces (reps, time) do not (D5).
- **Template**: a named list of exercises with order and superset groups; never numbers.
- **Superset**: a group of adjacent exercises done alternately; a marker only (D10).

## Information architecture

One axis, time; one object, the page.

```text
Logbook (opens at today)
├── Today's page
│   ├── workout in progress → the workout page
│   └── none → blank page: start from a template, or empty
├── Earlier pages (scroll back) → any past workout, editable
├── Jump to date (month grid in a sheet)
└── Header menu → Templates, Exercises, Settings

Exercise history (from any exercise on any page, or exercise management)
└── trend line + dated rows → tap opens that page

Templates (manage: create, edit, reorder, group, archive)
Exercises (manage: rename, archive)
Settings (units, theme, backup export/import, rest notification preference, updates)
```

- **One page per workout.** A second workout on the same day is its own page; same-day pages sit together under one date, oldest first.
- **Secondary places.** Templates, exercises and settings are reached from one menu button in the logbook header, which lists Templates, Exercises and Settings. They are not peer destinations: no tabs. Templates can also be started from today's blank page.
- **Jump to date.** A sheet with a month grid; days with workouts are marked, and swiping changes the month. Tapping a marked day opens its page; tapping an unmarked day asks to log a workout on that date ("Log a workout on Tue 1 Dec?") and creates the page only when confirmed, so a stray tap never leaves an empty page.
- **First run.** The app opens at today's blank page like any other day. While the logbook is empty, that page also offers "Import a backup" beside starting an empty workout. Import stays in Settings. There is no welcome flow.

## Interaction model

### The workout page

- Shows every exercise, its pending and confirmed sets, superset groups and notes. The lifter confirms any set in any order (D4).
- **Confirm**: one tap records the pending set as shown. Editing values first and then confirming records the change.
- **After confirming**: the difference from the source workout shows compactly (`+2 reps`, `+2.5 kg`).
- **Add set**: always available at the end of each exercise. The new pending set copies the exercise's last set in this workout, or the source workout's matching set.
- **Skip, delete, reorder, add exercise, group or ungroup**: ordinary edits, one action each.
- The app never starts timers, advances focus or opens anything in response to a confirm (D7).

### Copy forward

- Starting from a template creates every template exercise with pending sets copied from each exercise's source workout: same set count and values (D2, D3).
- Adding an exercise to any workout copies its sets the same way.
- An exercise with no history gets one empty pending set; the next added set copies the set just done.
- Last time's values stay visible beside each pending set.

### Decision values carry forward

Changing a decision value (weight, distance) on a pending set updates later pending sets of that exercise that held the same value. Result values (reps, time) never propagate (D5).

### Measures

| Measure           | Fields                          | Carries forward  | Trend metric                                                   |
| ----------------- | ------------------------------- | ---------------- | -------------------------------------------------------------- |
| Reps (default)    | reps, optional weight           | weight           | estimated 1RM of best set if weighted; most reps if bodyweight |
| Time              | time, optional weight           | weight           | longest time                                                   |
| Distance and time | distance, time, optional weight | distance, weight | speed                                                          |

New exercises default to reps with weight. Each measure is one domain definition that drives inputs, comparison, carry-forward and trend (D17).

### Rest timer

- A countdown started by one tap from an exercise (D6, D11).
- Duration is the last one used for that exercise (same template, then anywhere, then last used overall).
- Adjusting a running timer by 15 seconds (-15 s, +15 s) updates that remembered duration.
- A running timer shows as a compact chip in the screen header, on every screen, with the remaining time. Tapping the chip opens a small sheet with the large countdown, -15 s, +15 s and cancel. It never covers the page.
- One timer at a time; starting another replaces it. Cancel is one action.
- Completion: refined sound and haptics in the foreground; an Android notification in the background if the lifter allowed it.

### Stopwatch

A tool the lifter starts for time and distance-and-time sets. It shows in the same header chip as the rest timer, counting up; tapping the chip opens the sheet with Stop, stopping fills the set's time, and confirming stays a separate action.

### Finishing

- Finish opens a small confirmation dialog that states the consequence, for example "Finish workout? 3 unconfirmed sets will be removed." (D12).
- If the exercise list, order or grouping differs from the template, the dialog adds "Also update <template>", off by default (D15).
- On finish, pending sets are removed and the page becomes a past page in place. No summary screen.
- A finished workout can be reopened. Duration runs from the first to the last confirmed set.
- Starting a new workout finishes any open one.

### Templates

- Any page, current or past, can be saved as a template.
- Templates are edited directly: exercises, order, superset groups. They hold no numbers.
- They change from a workout only through the finish dialog option.

### Exercises

- Adding an exercise means typing. Matches show the lifter's exercises by recency, then seeded names (D16). Before anything is typed, the sheet lists the lifter's exercises by recency, or A-Z when none has been used yet; there is no browsing by muscle or equipment.
- A new name becomes an exercise inline, asking for a measure only if reps is wrong.
- Exercise management: rename, archive.

### Exercise history

- A trend line of the measure's metric, drawn as a shape with no headline number or 1RM claim (D13, D14).
- Below it, dated rows newest first: `60 × 8, 8, 7` with the difference from the previous workout.
- Tapping a point or row opens that page.
- Reachable from the exercise on any page, including during a workout.

## Core journeys

1. **Template workout**: open app → today's page → pick template → page fills with copied sets → lift, tap confirm per set → finish → confirm dialog.
2. **Spontaneous workout**: today's page → empty → type an exercise → its sets copy from last time anywhere → confirm → add the next exercise → finish.
3. **Progression day**: change set 1's weight → sets 2-3 follow → lift → enter actual reps where they differ → confirm.
4. **Going off plan**: rack taken → add a different exercise or reorder; one more set → add set; shoulder off → skip remaining sets or just finish.
5. **Superset**: grouped exercises sit together → confirm sets alternately in any order.
6. **Rest**: after a set, tap rest on the exercise → remembered duration runs → phone locked → notification on completion.
7. **Program change**: add an exercise during a template workout → finish → tick "Also update template".
8. **Is it moving?**: tap an exercise → trend line and rows → tap an old row → that page.
9. **Fix the past**: jump to a date → open page → edit or reopen; backfill a missed workout on a past date.
10. **First install**: install beside the current app → export a v1 backup from it → today's blank page → Import a backup → full history, templates and exercises → copy forward works from the first workout.

## Feature inventory

| Feature                                           | Verdict                                                                 |
| ------------------------------------------------- | ----------------------------------------------------------------------- |
| Progression suggestion                            | Remove                                                                  |
| Muscle and equipment metadata, browsable library  | Remove                                                                  |
| Reps-and-time tracking                            | Remove                                                                  |
| Health Connect steps                              | Remove                                                                  |
| Effort rating (unused)                            | Remove                                                                  |
| Personal records                                  | Change: quiet marker on rows and pages, never a celebration (after MVP) |
| Calendar                                          | Change: jump to date                                                    |
| Progress charts, estimated 1RM number             | Change: one trend line per exercise, shape only                         |
| Home screen, start workout sheet, recent workouts | Change: today's page                                                    |
| Six tracking types                                | Change: three measures, weight optional                                 |
| Custom exercises                                  | Change: inline creation by typing a new name                            |
| Rest timer, Android notifications                 | Change: one tap, remembered per exercise, never auto-started            |
| Supersets                                         | Change: grouping marker only                                            |
| Workout and exercise notes                        | Keep                                                                    |
| Editing past workouts, backfilling                | Keep                                                                    |
| Stopwatch for timed sets                          | Keep, user-started                                                      |
| Backup export and import                          | Keep                                                                    |
| In-app APK updates                                | Keep                                                                    |
| kg or lb, light, dark or system theme             | Keep                                                                    |
| Automatic cloud backups                           | Keep, after MVP                                                         |
| iOS                                               | Not tested for MVP; code stays cross-platform                           |
| Copy forward with decision values carrying        | Introduce                                                               |
| Logbook structure                                 | Introduce                                                               |
| Template update from the finish dialog            | Introduce                                                               |
| v1 backup importer                                | Introduce                                                               |
| Set types (warm-up, drop set)                     | Do not introduce                                                        |

## MVP scope

The smallest app the lifter switches to for every workout.

**In**

- Logbook: opens at today, scroll back through pages, jump to date.
- Workout page: copy forward, decision values carrying, one-tap confirm, add set, skip, reorder, add exercise, supersets, notes.
- Finishing: dialog with template update option, reopen, edit past pages, backfill.
- Templates: save from any page, start, edit, manage.
- Exercises: type to add with seeded suggestions, three measures, rename, archive.
- Rest timer with remembered durations and notifications; stopwatch.
- Exercise history: rows and trend line.
- Backup export and import, including the v1 importer.
- Android, in-app APK updates, kg or lb, theme.
- Installs beside the current app with its own application id and database (D19).

**After MVP**

- Automatic cloud backups.
- Quiet personal-record marker.
- Merging duplicate exercises.
- Assisted exercises (negative weight).

## Constraint types

| Type                       | Items                                                                                                                                                                                                                                                                                                                                                                                                      |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Product decisions          | D1-D18, D20, D21                                                                                                                                                                                                                                                                                                                                                                                           |
| Domain requirements        | Existing history carries over (D19); confirmed sets are records, pending sets are plans; a workout's duration derives from confirmed sets                                                                                                                                                                                                                                                                  |
| Technical constraints      | Offline, no backend for core features; Android exact alarms and notifications for rest completion ([ADR 0006](adr/0006-reconcile-android-rest-timers-with-native-notifications.md), [ADR 0007](adr/0007-set-an-explicit-android-permission-policy.md)); direct distribution through GitHub Releases ([ADR 0001](adr/0001-use-github-releases-for-android-full-apk-updates.md)); reliable local persistence |
| Implementation preferences | Measures as one domain definition each (D17); new screens built directly on the new design system; Expo, SQLite and Drizzle unchanged                                                                                                                                                                                                                                                                      |
