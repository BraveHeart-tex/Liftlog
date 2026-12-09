# Rebuild LiftLog as a native logbook

- **Status**: Accepted
- **Decision**: 0002
- **Date**: 2026-12-09

## Context

LiftLog was designed before the current AI-assisted workflow. Its owner and only user found the whole app generic and web-like, and the execution aids (rest timers, supersets) right in intent but wrong in practice. A first-principles product rediscovery treated the existing app as evidence, not a specification.

Evidence from the existing app:

- The glossary defined no training terms (exercise, set, template, superset, tracking type, personal record); nearly every entry covered rest timers, app updates or backups. The training model had never been articulated.
- Templates were ordered exercise lists with superset grouping and no targets. Sets already had `pending` and `completed` states, and workouts linked to their template.
- A progression rule suggested adding weight after repeated identical sets, with an estimated 1RM display.
- Six tracking types, a 31-exercise seeded library with muscle and equipment metadata, Health Connect steps and an unused effort-rating column existed without a decision tying them to the product's job.

This record holds the decisions and why. [Product spec](../product-spec.md) holds what to build.

## Decision

### Persona and model

- **D1** - LiftLog is built for its owner: a self-directed lifter who needs no hand-holding (no demos, videos, instructional notes or coaching). It is a logbook with native-app ergonomics: record every set, reuse that data next workout, templates for repeated workouts, per-exercise history. A logbook beats paper only by reusing its own data and by execution tools; that is its whole advantage.
- **D7** - The user is in control. The app prepares data and provides tools; it never acts on its own. Starting, stopping or changing state is always the user's action. This rules out auto-advance, auto-started timers, uninvited summaries, celebrations or prompts, and auto-finish.
- **D8** - LiftLog must feel like a first-party native app: refined, unobtrusive press feedback, motion and countdowns, a considered palette, nothing generic or web-like. Visual specifics belong to the design phase.
- **D21** - LiftLog has its own visual identity rather than Material Design or a copy of iOS. Apple's first-party apps and Human Interface Guidelines are the reference for visual style, motion and interaction rules. Android system behavior (back gesture, edge-to-edge, notifications, permissions) follows Android, because breaking platform mechanics feels broken, not distinctive.

### Recording sets

- **D2** - Copy forward. A workout's sets start as pending copies of last time's matching sets. One tap confirms a set unchanged; adjusting then confirming records a change. Last time stays visible and the difference shows compactly after confirming. The app applies no progression rule: the lifter decides progression, and repeating last time should cost almost nothing.
- **D3** - Copy forward reads the last time the exercise was done in the same template, falling back to the last time anywhere. Templates hold exercises, order and superset groups, never numbers, so they stay current without editing and an exercise can play different roles in different templates.
- **D5** - Decisions carry forward, results don't. Changing a pending set's weight updates later pending sets of that exercise that had the same weight; sets with a different weight (pyramids, drop sets) are untouched. Results (reps, times) never carry forward. A progression day costs one edit.

### The workout page

- **D4** - A workout is a page you write on, not a flow the app runs. All its exercises and pending sets are visible; any set can be confirmed in any order. Adding a set, skipping, reordering and adding an exercise are ordinary edits. The app keeps no "where you are" pointer. Planned and spontaneous workouts share one model: a template pre-fills the page, an empty workout starts blank.
- **D10** - A superset is a grouping marker only: grouped exercises show as one unit on the page and in history, and templates remember the group. No rest rules, forced alternation or app-tracked rounds.
- **D12** - Finish opens a small confirmation dialog that states the consequence ("3 unconfirmed sets will be removed"); there is no summary screen. Unconfirmed sets are discarded because a logbook records what happened. A finished workout can be reopened. Duration runs from the first to the last confirmed set, so forgetting to finish never corrupts data. Starting a new workout finishes any open one.
- **D15** - When a workout's exercise list, order or grouping differs from its template, the finish dialog offers "Also update <template>", off by default. One-off swaps cost nothing; deliberate program changes cost one tick.

### Tools

- **D6** - The rest timer is a countdown the user starts. Confirming a set starts nothing.
- **D11** - Starting rest is one tap from an exercise, using the duration last used for that exercise (same template, then anywhere, then last used overall). Adjusting a running timer updates the remembered duration. One timer runs at a time; completion gives refined sound and haptics, and an Android notification in the background.

### Structure

- **D9** - The app opens the logbook: one chronological run of workout pages, opened at today. A workout in progress is today's page; otherwise today's page is blank and offers ways to fill it (template or empty). Going back through pages is history. A calendar is a way to jump to a date, not a destination. An exercise's history is an index across the logbook. One axis (time) and one object (the page) replace home, history and calendar destinations.

### Progress

- **D13** - An exercise's history is dense dated rows (`60 × 8, 8, 7` with the difference from the previous workout) plus one trend line, which catches slow stalls that rows hide.
- **D14** - The trend line plots each workout's best set: estimated 1RM for weighted reps, most reps for bodyweight, longest time for timed sets, speed for distance and time. It is drawn as a shape only and never stated as a number or a 1RM claim; rows carry the real numbers, and tapping a point opens that workout.

### Exercises

- **D16** - An exercise is a name and a measure. Adding one means typing: the user's exercises by recency first, then seeded names as suggestions. A new name becomes an exercise in the same flow; there is no separate custom-exercise concept. Muscle and equipment metadata are dropped. Rename and archive live in one place.
- **D17** - An exercise measures reps (the default), time, or distance and time. Weight is optional on every set: blank means bodyweight, filled means load. New exercises default to reps with weight, so most need no choice. Weight and distance carry forward; reps and times are results. Each measure is defined once in the domain (fields, comparison, carry-forward rule, trend metric) and drives the UI.

### Scope and data

- **D18** - Feature inventory: see [Product spec](../product-spec.md#feature-inventory).
- **D19** - Existing history carries over through a one-way importer for backup schema version 1 ([decision 0001](0001-data-export-format-and-import-semantics.md)). Copy forward and trend lines are worthless without history; the versioned backup contract lets the new schema owe nothing to the old one. The rebuild installs beside the current app under its own Android application id and keeps its own database file; it never opens the current app's `workout.db`. History moves by exporting a v1 backup from the current app and importing it, and the current app is uninstalled once the lifter has switched. Both apps keep working during the switch.
- **D20** - MVP scope: see [Product spec](../product-spec.md#mvp-scope).

## Consequences

- The app is rebuilt, not refactored. New screens are built directly on the new design system rather than migrating current screens.
- The training domain needs glossary terms (copy forward, pending set, measure, logbook page) when the build starts.
- Data lost on import: time on reps-and-time sets, effort ratings, muscle and equipment metadata. Personal records are rebuilt from history.
- iOS is not tested for the MVP; the code stays cross-platform.
- The current progression suggestion, estimated 1RM number, chart stack, start workout sheet and steps feature have no place in the new app.

## Alternatives considered

### Progression companion or prescribed program

The app would apply a progression rule or a program's targets to pre-fill sets. Every rule encodes a method (double progression, RPE, percentages); for a lifter with their own method that is coaching. Rejected by D1 and D2.

### Template stores target numbers

Targets drift from what is actually lifted and must be maintained by hand. Rejected by D3.

### App-maintained "next set" pointer

The app would track the current set, start rest on confirm and advance through supersets. It needed growing special cases (an extra set, finishing an exercise early) and made the app run the workout. Rejected by D4 and D7.

### Auto-started count-up rest clock

Every confirmed set would start a clock with a per-exercise alert threshold. Starting rest automatically is limiting; the timer is a tool used only when wanted. Rejected by D6.

### Launcher home screen

Start actions, templates and recent workouts with history, calendar and exercises as separate destinations. The generic fitness-app home; it splits now from then. Rejected by D9.

### Implicit workout end

Workouts end at midnight or after inactivity. Needs rules that make the app act on its own. Rejected by D12.

### Template always equals its last workout

No dialog, but every one-off swap leaks into the next workout. Rejected by D15.

### Rows only, or an analytics view

Rows alone hide slow stalls; an analytics view (volume, muscle balance, record charts) answers questions the persona does not ask. Rejected by D13.

### Six tracking types

Six input layouts and comparison rules, plus a choice on every new exercise. Reps-and-time was unused for strength work; distance and time stays for hill sprints. Rejected by D17.

### Fresh start or in-place migration

A fresh start loses copy forward for weeks; migrating the database in place shapes the rebuild around the old schema. Rejected by D19.
