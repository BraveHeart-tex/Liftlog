---
name: LiftLog - The Meet Board
description: Visual identity for the LiftLog rebuild, taken from the approved design-lab prototype.
colors:
  board-ground: '#0C0D0E'
  board-surface: '#16181A'
  board-rule: '#2A2E33'
  board-lit: '#F2F2F0'
  board-dim-large: '#6F7479'
  board-dim-small: '#868B90'
  board-meta: '#8F949A'
  board-lamp: '#FFFCF2'
  board-lamp-glow: '#FFF3D6'
  board-removal: '#F0565B'
  board-control-border: '#60656B'
  sheet-paper: '#FAFAF8'
  sheet-surface: '#FFFFFF'
  sheet-rule: '#DADBD8'
  sheet-ink: '#111214'
  sheet-dim-large: '#868A8F'
  sheet-dim-small: '#6B7075'
  sheet-meta: '#5F646A'
  sheet-removal: '#C8102E'
  sheet-control-border: '#8A8E93'
typography:
  display:
    fontFamily: 'Big Shoulders Text'
    fontSize: '34px'
    fontWeight: 800
    lineHeight: '42px'
  headline:
    fontFamily: 'Big Shoulders Text'
    fontSize: '36px'
    fontWeight: 700
    lineHeight: '44px'
  title:
    fontFamily: 'Big Shoulders Text'
    fontSize: '21px'
    fontWeight: 700
    lineHeight: '26px'
  label:
    fontFamily: 'Big Shoulders Text'
    fontSize: '18px'
    fontWeight: 700
    lineHeight: '22px'
    letterSpacing: '0.6px'
  body:
    fontFamily: 'Roboto, system-ui, sans-serif'
    fontSize: '14px'
    fontWeight: 400
    lineHeight: '20px'
    fontFeature: 'tnum'
  caption:
    fontFamily: 'Roboto, system-ui, sans-serif'
    fontSize: '11px'
    fontWeight: 400
    lineHeight: '14px'
    letterSpacing: '1.2px'
rounded:
  dialog: '20px'
  panel: '24px'
  pill: '28px'
spacing:
  xs: '4px'
  sm: '6px'
  md: '12px'
  lg: '16px'
  page: '20px'
  section: '36px'
components:
  button-primary:
    backgroundColor: '{colors.board-lit}'
    textColor: '{colors.board-ground}'
    typography: '{typography.label}'
    rounded: '{rounded.pill}'
    height: '52px'
  button-outline:
    backgroundColor: 'transparent'
    textColor: '{colors.board-lit}'
    typography: '{typography.label}'
    rounded: '{rounded.pill}'
    height: '52px'
  button-removal:
    backgroundColor: 'transparent'
    textColor: '{colors.board-removal}'
    typography: '{typography.label}'
    rounded: '{rounded.pill}'
    height: '52px'
  rest-pill:
    backgroundColor: 'transparent'
    textColor: '{colors.board-meta}'
    rounded: '{rounded.pill}'
    height: '56px'
  dialog:
    backgroundColor: '{colors.board-surface}'
    rounded: '{rounded.dialog}'
    padding: '24px'
  editor-panel:
    backgroundColor: '{colors.board-surface}'
    rounded: '{rounded.panel}'
    padding: '22px 20px 40px'
---

# Design System: LiftLog - The Meet Board

LiftLog's identity for the rebuild described in the [product spec](docs/product-spec.md) and [0002](docs/decisions/0002-rebuild-liftlog-as-a-native-logbook.md). Its colours are the app theme: semantic tokens in `global.css` (`.theme-dark` is Board, `.theme-light` is Scoresheet), generated into `src/theme/colors.generated.ts`. The sign numerals are `appFonts.sign` in `src/theme/fonts.ts`. Screens built before the rebuild use these tokens through their old components and are replaced screen by screen. The reference implementation is the development-only prototype at `liftlog://design-lab` (`src/features/design-lab/`).

## Overview

**Creative North Star: "The Meet Board"**

A powerlifting meet's attempt board. Numbers are painted in condensed sign numerals on hairline-ruled rows. An attempt that is still to come is dim, and a lamp lights when it counts. The lifter reads today's numbers at a glance, between sets, with chalk on their hands. The interface stays quiet. It moves only when the lifter touches it, and the lamp is its one expressive moment.

There are two themes, and both are first-class. **Board** (dark) is the lit sign: matte black ground, warm white numerals and a lamp with a soft bloom. **Scoresheet** (light) is the official's sheet: off-white paper, black print, and a filled black dot as the lamp, with no glow. The theme follows the system setting.

The identity is its own. It is not Material (D21). Apple's first-party apps are the reference for restraint, type discipline and feedback. Android system behaviours stay native: system back, the predictive back gesture, edge-to-edge drawing and the system font scale.

**Key Characteristics:**

- Sign numerals (Big Shoulders Text) for names and numbers, with a plain sans for small print.
- Dim means pending and lit means confirmed. One state change, carried by colour and the lamp.
- Rows on hairline rules. No cards.
- Monochrome plus a single removal red.
- Motion and haptics only in response to touch.

## Colors

The palette is monochrome. Hierarchy comes from lightness, not hue. Each role below names its `global.css` token, which has a Board and a Scoresheet value. Status tokens (`success`, `warning`, `info`, `progress-*`) are monochrome too, so state never depends on hue.

### Primary

- **Lit** (`foreground`, `primary`, `primary-text`; `primary-foreground` on a lit fill): confirmed values, titles, lift names and the filled primary button. On the board it's a warm white, because cold white reads as a screen and warm reads as a lamp-lit sign.
- **Lamp** (`lamp`, with `lamp-glow` on the board only): the confirmed-set lamp. On the board the bloom is a soft shadow of the glow colour; the scoresheet has no glow.

### Neutral

- **Ground and surface** (`background`, `card`; `popover` and `muted` one step up): the page, and raised layers (dialog, editor panel, pressed row).
- **Rule** (`border`): hairline row and bar separators.
- **Dim large** (`dim-large`): pending weight and reps at headline size. It only needs large-text contrast (at least 3:1) and must never be used below 18px.
- **Dim small** (`dim-small`): pending small text, last-time values, and the rest pill's sub-line, on `background` or `card` only (at least 4.78:1 there; it falls below 4.5:1 on Scoresheet `muted`).
- **Meta** (`muted-foreground`): labels, dates, column headers and the idle rest clock.
- **Control border** (`control-border`): outlines of idle controls such as the rest pill, outline buttons and steppers.

### Tertiary

- **Removal** (`danger`): the remove action only. It reads as red pen on a scoresheet.

### Named Rules

**The Lamp Rule.** Confirmation is shown by the lamp lighting and the numbers stepping from dim to lit. Nothing else signals "done": no green, no check marks, no strikethrough.

**The One Red Rule.** Red appears only on actions that remove data. It is never used for emphasis, warnings that remove nothing, or brand.

## Typography

**Sign numerals:** Big Shoulders Text (SemiBold 600, Bold 700, ExtraBold 800), bundled from `assets/fonts/big-shoulders-text/` (OFL).
**Small print:** the app body face, Instrument Sans (`appFonts.faces`), through the shared `Text` primitive. The prototype sets small print in the system sans; which face the rebuild keeps is still open.

### Hierarchy

- **Display** (ExtraBold, 32-34px, line height 40-42px): the workout title on the page and the exercise title in a detail. Capitals.
- **Headline** (Bold, 36px over 44px for weight; 28px over 34px for reps; SemiBold 20px for the `×`): set values in the detail. The numbers are the largest thing on any logging screen.
- **Title** (Bold, 21px over 26px on the page; 26px over 32px for a section in a superset detail): lift names. Capitals.
- **Label** (Bold 18-19px for button labels; SemiBold 14-16px with 0.8px tracking for small control labels): capitals.
- **Body** (small-print face, 14px over 20px, tabular figures): today's sets on a page row and last-time values.
- **Caption** (small-print face, 11-12px, 1-1.2px tracking, uppercase): column headers ("Today", "Last") and the date line.

### Named Rules

**The Numbers Outrank Names Rule.** On a logging screen the set values are bigger than any lift name. On the page, names lead and the lamp strip carries the state.

**The Android Text Rule.** Big Shoulders text on Android: uppercase the string in code, never with `textTransform`. Never use `tabular-nums` on this face. Set `lineHeight` to at least 1.2× the font size. Cap display numerals with `maxFontSizeMultiplier={1.25}` so they scale with the system font size but can't break the layout. Breaking any of these clips glyphs, drops wrapped lines or adds phantom ones. Verify font-scale changes from a cold start, because Android keeps stale text layouts when the scale changes while the app is open.

## Layout

- **Page margin** 20px, on both screens.
- **Workout page:** a header (title and elapsed clock on one baseline, date line under them), then one hairline-ruled row per exercise (16px vertical padding). Each row has the name with a lamp strip on the right (10px lamps, 6px gap) and today's sets beneath. A superset is one row holding its exercises, joined by a 2px bracket in the left margin. The bottom bar holds Finish on the right and a running rest beside it.
- **Exercise detail:** a back control, the title, a Today/Last column header on a rule, then set rows (68px minimum): set number, values, last time and difference, and the lamp. A dashed Add set row follows. The rest pill fills the bottom bar. A superset's detail stacks its exercises with 36px between them.
- **Bottom bars** sit on a hairline rule above the safe-area inset. Content scrolls under them.

## Elevation & Depth

The system is flat, with tonal layering. Raised layers (dialog, editor panel) use the surface colour and a hairline border over the `scrim` token (62% black on the board, 36% ink on the scoresheet). The only shadow is the lamp bloom (`0 0 16-18px 6-7px` in the glow colour, opacity animated), which is light, not elevation.

**The No-Card Rule.** Content sits on hairline rules, never in cards or boxed containers.

## Shapes

- Controls are pills: a radius of half the height (56px rest pill and Finish, 52px dialog buttons, 48px round steppers and back control).
- Panels are softly rounded: 20px for the dialog, 24px top corners for the editor panel.
- Lamps are circles: 18px in set rows and 10px in the page strip, with a 1.5px ring when unlit.
- Add set is the only dashed outline. It marks a slot to fill, not a control that exists yet.

## Components

### Buttons

- **Primary:** a filled pill in the lit colour, with ground-coloured Big Shoulders Bold capitals. Pressing drops opacity to 0.72-0.8.
- **Outline:** a 1.5px control-border pill with lit-colour text.
- **Removal:** a text-only pill in removal red.

### Navigation

The page lists exercises, and a row press tints the row with the surface colour and opens the detail. The detail has a 48px round back control (arrow left) and honours system back. There is no next or previous exercise navigation, no tab bar inside a workout, and no header bar.

### The lamp (signature component)

The confirm control and the identity's one expressive moment.

- **Confirm:** the lamp warms up in 110ms (ease-out cubic). On the board, its glow peaks at 0.9 opacity in 110ms, then settles to 0.32 over 520ms. The numbers step from dim to lit along with it, with a rigid haptic.
- **Undo:** the lamp switches off over 180ms, the glow fades in 160ms, with a selection haptic.
- **Press:** the lamp shrinks to 0.88 while held, and its tap target is at least 56px.
- **Reduced motion:** the state changes instantly. Colour and haptics stay.

### Set row

Values on the left (tap to edit), last time on the right in dim small text, then the lamp. After a confirm, the difference from last time shows under the last-time value in meta ("+2.5 kg", "−1 rep").

### Rest pill

An outlined pill with the clock in Big Shoulders Bold 28px, a "REST" label and the exercise name. A tap starts the countdown (light haptic), and the border and clock turn lit. A tap while running cancels it. At zero it flashes the lamp colour (120ms in, 900ms out) with a success haptic. One countdown is shared across screens.

### Dialog and editor panel

- **Finish dialog:** a centred surface with a Display-style title and a sentence that states the consequence, then Cancel (outline) and Finish (primary). Fades in over 180ms over a 160ms scrim fade.
- **Editor panel:** slides up in 220ms and down in 160ms. It has kg and reps steppers (48px round, selection haptic per step) and Remove (removal) and Done (primary).

## Do's and Don'ts

### Do:

- **Do** let dim and lit carry the pending and confirmed state, with the lamp as the confirm control.
- **Do** keep set values the largest type on a logging screen.
- **Do** separate content with hairline rules and the 20px page margin.
- **Do** pair every confirm, undo, step and timer event with its haptic, fired on the same frame as the visual change.
- **Do** design every screen in both Board and Scoresheet.

### Don't:

- **Don't** put content in cards or tinted boxes.
- **Don't** add an accent colour. Use red only for removal.
- **Don't** animate anything the lifter didn't touch. Nothing starts, advances or opens on its own.
- **Don't** use Material components or ripple-heavy Material styling. Keep Android system behaviours.
- **Don't** set Big Shoulders text with `textTransform`, `tabular-nums` or a line height under 1.2×.
