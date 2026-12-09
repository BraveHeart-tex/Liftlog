# Product

<!-- impeccable:product-schema 1 -->

## Platform

android

## Users

LiftLog is built for one kind of lifter: self-directed and experienced, training hypertrophy and strength on repeated workouts with occasional spontaneous ones. They need no demos, videos, instructions or coaching. They use LiftLog mid-workout, one-handed, between sets, with little attention to spare.

## Product Purpose

LiftLog is a native logbook. It opens to today's page, already filled with last time's sets, so repeating last time costs one tap per set and progressing costs one edit. It remembers everything (sets, rest durations, supersets, templates) and decides nothing. Progress reads like a logbook column: dense dated rows with one trend line for the shape over months.

Success means the lifter records a whole workout without thinking about the app, and every past workout is there when they want it.

## Positioning

Not a coach, not a program, not an analytics dashboard. LiftLog keeps a paper logbook's directness and adds what paper cannot do: reuse its own data, time rest when asked and feel like a first-party native app. Local-first: no account, no network, the lifter's data stays theirs.

## Operating Context

- Used in the gym during active workouts, between sets, often one-handed and with the phone locked between uses.
- The app opens to the logbook at today: a workout in progress, or a blank page to fill from a template or from scratch.
- Rest timers and stopwatches run only when the lifter starts them; rest completion can notify in the background on Android.
- All data lives in SQLite on the device; backups are portable JSON files.

## Capabilities and Constraints

- Target direction and MVP scope: [docs/product-spec.md](docs/product-spec.md). Decisions and rationale: [decision 0002](docs/decisions/0002-rebuild-liftlog-as-a-native-logbook.md). The current app predates both and is being rebuilt.
- Fully usable offline; no account, cloud service or network for core operation.
- Android first; the code stays cross-platform but iOS is not tested for the MVP.
- Workout interactions must stay instant, including transitions and animations.
- The app never acts on the lifter's behalf: it prepares data and provides tools.

## Brand Commitments

- Product name: LiftLog.
- Product character: direct, private, quiet, capable and refined. It should feel like a first-party native app, never a website.
- Own visual identity: not Material Design, not a copy of iOS. Apple's first-party apps and Human Interface Guidelines are the reference for visual style, motion and interaction rules; Android system behavior (back gesture, edge-to-edge, notifications, permissions) follows Android.
- App icon and splash assets live in `assets/images/`.

## Evidence on Hand

- The owner is the only user; decisions come from their training and the 2026-12-09 product rediscovery.
- `src/` holds the current app, which predates the product spec.
- `assets/sounds/` holds the current rest timer and stopwatch sounds.
- No testimonials, adoption figures, benchmarks or pricing claims exist; do not fabricate them.

## Product Principles

1. The user is in control: the app prepares data and provides tools; it never acts on its own.
2. No hand-holding: no instruction, coaching or prescription.
3. Same as last time costs almost nothing: copy forward; decisions carry, results don't.
4. Native and refined: first-party feel, never web-like.
5. Small rule sets: a model that needs growing special cases is the wrong model.
6. Local-first: offline, no account, portable data.
