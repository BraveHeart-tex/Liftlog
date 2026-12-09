---
version: 1
slug: 'src-app'
primary_target: 'src/app'
related_targets: []
---

Scope: the workout page of the LiftLog rebuild (today's page in the logbook), Operate mode. Prototyped as a dev-only route with sample data on the Android emulator; it seeds the rebuild.

Audience and task: one experienced lifter mid-workout, one-handed, glancing between sets; confirm pending sets, adjust weight or reps, add sets, start rest, finish.

## Direction contract

THESIS: Today's workout is a meet attempt board: every set is an attempt, and confirming one lights a lamp. It refuses the category's card-per-exercise set table with checkbox columns.

OWN-WORLD: Dark is the board: matte black ground, white condensed sign numerals, pending attempts dim grey, a warm white lamp with a soft bloom, red only for removal. Light is the meet scoresheet: white paper, black print, a filled black dot as the lamp, red pen for removal. Big Shoulders Text for lift names and numerals, lift names in capitals; system sans for small labels. Lifts sit on hairline rules, never in cards.

STORY: The lifter sees at a glance which attempts are lit and which are dim, lifts, taps the attempt, and it lights.

FIRST VIEWPORT: The workout page: the workout name in capitals with the elapsed clock on the same line, a date and unit line, then one hairline row per exercise: the name in capitals with a strip of small lamps (one per set) at the right, and today's sets in brief beneath, confirmed sets lit. A superset is one row holding its exercises, joined by a thin bracket in the left margin. Finish sits bottom right; a running rest shows beside it. Tapping a row opens the exercise detail: the name as the title, set rows with weight and reps large in sign numerals (dim until confirmed), last time's matching set and the difference beside them, the lamp at the right as the confirm control, a dashed Add set row, and the rest pill at the bottom. A superset's detail holds its exercises one after another.

FORM: Meet attempt board, position 1 on the ordered list (taken as the pick card). seed:ae058fc9ffa7b692. Signature interaction: the lamp lighting on confirm, a fast warm-up bloom with a haptic tick while the numerals step from dim to lit.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved

- List-detail split (D4 as rewritten): the one-detail superset is on trial; judge it on real supersets.
- Editing an attempt's values: the prototype uses a bottom panel with steppers, opened by long press; inline numeric entry not yet tried.
- Android text with Big Shoulders: uppercase strings in code (not `textTransform`), no `tabular-nums` on that face, and a `lineHeight` at or above 1.2x the font size; smaller line heights clip wrapped lines or add phantom ones.
- Android keeps stale text layouts when the system font size changes while the app is open (the activity restarts, the JS runtime does not); verify font-scale changes from a cold start and decide in the rebuild whether to re-measure on a font-scale change.
