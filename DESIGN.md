---
name: LiftLog
description: A calm, high-performance native interface for frictionless workout logging.
colors:
  ignition-orange: '#D23C00'
  ignition-glow: '#FF7A33'
  ember-text: '#B5300F'
  forged-carbon: '#1A1917'
  chalk-canvas: '#F6F3EF'
  steel-plate: '#252422'
  chalk-white: '#F0ECE8'
  clean-white: '#FFFFFF'
  lifted-graphite: '#2E2C2A'
  warm-ink: '#1A1512'
  paper-white: '#FCFBF9'
  worn-iron: '#33312E'
  rack-gray: '#3D3B38'
  chalk-stone: '#EEEAE5'
  steel-dust: '#C5BFB8'
  dark-steel: '#3A3330'
  muted-ash: '#A19C96'
  muted-clay: '#6B6460'
  chalk-edge: '#C9C2BB'
  rep-green: '#34C76A'
  rep-green-deep: '#016E2E'
  timer-amber: '#F5A623'
  timer-ochre: '#8B5304'
  failure-red: '#FF7085'
  failure-crimson: '#BA022E'
  rest-blue: '#4DB8FF'
  rest-blue-deep: '#0061A8'
  steady-stone: '#A6A09B'
  steady-ash: '#64605B'
  primary-subtle-dark: '#311E15'
  primary-subtle-light: '#FFF1E9'
  primary-subtle-border-dark: '#6A2B0F'
  primary-subtle-border-light: '#FFB591'
typography:
  display:
    fontFamily: 'Instrument Sans, system-ui, sans-serif'
    fontSize: '28px'
    fontWeight: 700
  headline:
    fontFamily: 'Instrument Sans, system-ui, sans-serif'
    fontSize: '24px'
    fontWeight: 600
  title:
    fontFamily: 'Instrument Sans, system-ui, sans-serif'
    fontSize: '19px'
    fontWeight: 500
  body:
    fontFamily: 'Instrument Sans, system-ui, sans-serif'
    fontSize: '15px'
    fontWeight: 400
  body-medium:
    fontFamily: 'Instrument Sans, system-ui, sans-serif'
    fontSize: '15px'
    fontWeight: 500
  label:
    fontFamily: 'Instrument Sans, system-ui, sans-serif'
    fontSize: '13px'
    fontWeight: 400
  caption:
    fontFamily: 'Instrument Sans, system-ui, sans-serif'
    fontSize: '12px'
    fontWeight: 500
  overline:
    fontFamily: 'Instrument Sans, system-ui, sans-serif'
    fontSize: '12px'
    fontWeight: 500
    letterSpacing: '0.05em'
rounded:
  sm: '8px'
  md: '12px'
  lg: '16px'
  xl: '20px'
  pill: '9999px'
spacing:
  '1': '4px'
  '2': '8px'
  '3': '12px'
  '4': '16px'
  '5': '20px'
  '6': '24px'
  '8': '32px'
  '10': '40px'
components:
  button-primary:
    backgroundColor: '{colors.ignition-orange}'
    textColor: '{colors.clean-white}'
    typography: '{typography.body-medium}'
    rounded: '{rounded.lg}'
    padding: '12px 16px'
    height: '48px'
  button-secondary:
    backgroundColor: '{colors.steel-plate}'
    textColor: '{colors.chalk-white}'
    typography: '{typography.body-medium}'
    rounded: '{rounded.lg}'
    padding: '12px 16px'
    height: '48px'
  input:
    backgroundColor: '{colors.steel-plate}'
    textColor: '{colors.chalk-white}'
    typography: '{typography.body}'
    rounded: '{rounded.md}'
    padding: '4px 12px'
    height: '48px'
  card:
    backgroundColor: '{colors.steel-plate}'
    textColor: '{colors.chalk-white}'
    rounded: '{rounded.md}'
    padding: '16px'
  chip-selected:
    backgroundColor: '{colors.ignition-orange}'
    textColor: '{colors.clean-white}'
    typography: '{typography.label}'
    rounded: '{rounded.pill}'
    padding: '12px 16px'
    height: '48px'
  chip-unselected:
    backgroundColor: '{colors.steel-plate}'
    textColor: '{colors.muted-ash}'
    typography: '{typography.label}'
    rounded: '{rounded.pill}'
    padding: '12px 16px'
    height: '48px'
---

# Design System: LiftLog

## Overview

**Creative North Star: "The Focused Training Floor"**

LiftLog is a calm, distraction-free environment for serious training. Its visual system behaves like premium gym equipment: dependable, responsive, and purpose-built. Warm industrial neutrals create a quiet field while Ignition Orange marks decisive action, active state, and progress.

Polish reinforces momentum, confidence, and fast decision-making rather than entertainment. The interface stays tactile and athletic without becoming loud; it is restrained enough to disappear during a set and precise enough to earn trust under repeated use.

**Key Characteristics:**

- Focused, tactile, athletic, calm, and confident.
- Structurally flat, with depth carried by tone, contrast, spacing, and borders.
- Compact enough for fast operation, but never cramped or fragile.
- Responsive motion and feedback that confirm action without delaying it.
- Native-aware behavior shared coherently across iOS and Android.

## Colors

The palette pairs warm, material neutrals with a single high-energy orange signal and restrained semantic colors for workout feedback. The implementation exposes these through semantic NativeWind tokens in `global.css`, with explicit light and dark theme overrides.

### Primary

- **Ignition Orange (`primary`):** The sole brand accent and primary action signal, as a fill: primary buttons, selected chips, switch tracks, active borders, and tints. One burnt orange in both appearances, deep enough to carry Clean White text (`primary-foreground`) at AA.
- **Ignition Glow / Ember Text (`primary-text`):** The same signal as text, icon, or line on a surface: text actions, spinners, selection, and chart lines. Dark appearance uses the brighter Ignition Glow, which reads on carbon where the burnt fill would be dim; light appearance uses deeper Ember Text, because the fill is not dark enough to read as text on chalk.
- **Focus ring (`ring`):** Ignition Glow in the dark appearance, Ignition Orange in the light appearance.

### Secondary

- **Rep Green / Rep Green Deep:** Successful completion and upward progress in dark and light appearances.
- **Timer Amber / Timer Ochre:** Caution and time-sensitive states in dark and light appearances.
- **Failure Red / Failure Crimson:** Destructive actions, validation failures, and downward or failed states.
- **Rest Blue / Rest Blue Deep:** Informational and rest-timer states.
- **Steady Stone / Steady Ash:** Unchanged progress and neutral comparisons.
- **Timer Amber / Timer Ochre (progress-down):** Downward progress shares the caution family instead of an orange, so it never reads as an action and is not mistaken for a destructive red. Direction icons carry the meaning alongside color.

### Neutral

- **Forged Carbon / Chalk Canvas:** The dark and light screen grounds.
- **Chalk White / Warm Ink:** The primary text colors for dark and light appearances.
- **Steel Plate / Clean White:** The standard card and input surfaces.
- **Lifted Graphite / Paper White:** Popovers and temporarily raised surfaces.
- **Worn Iron / Chalk Stone:** Secondary fills, muted controls, and grouped regions.
- **Steel Dust / Dark Steel:** Secondary foreground colors with stronger presence than muted text.
- **Muted Ash / Muted Clay:** Supporting labels, metadata, and inactive controls.
- **Rack Gray / Chalk Edge:** Dark and light separators and subtle component borders.
- **Primary Subtle / Primary Subtle Border:** Tinted selection and filter surfaces, with separate dark and light values for readable contrast.

### Named Rules

**The Orange Is Action Rule.** Ignition Orange must communicate action, selection, focus, or meaningful progress; it is not ambient decoration.

**The Readable Signal Rule.** Every text color token reaches 4.5:1 against background, card, popover, and muted surfaces and against its own 10-15% tint; on-fill foregrounds reach 4.5:1 on their fill; the focus ring and state fills reach 3:1 against background and card. A new or changed token that misses a pair is not shipped.

**The Tonal Structure Rule.** Separate hierarchy with warm surface steps and subtle borders before reaching for shadow.

## Typography

**Display Font:** Instrument Sans (with the native system sans-serif fallback)  
**Body Font:** Instrument Sans (with the native system sans-serif fallback)  
**Label Font:** Instrument Sans (with the native system sans-serif fallback)  
**Small print:** Instrument Sans (`appFonts.faces` in `src/theme/fonts.ts`), not the system sans, so body, label and caption text look the same on every device and keep tabular figures.

**Character:** Instrument Sans keeps the interface compact, legible, and neutral under repeated active use. Weight changes establish hierarchy; the system avoids decorative display typography.

### Hierarchy

- **Display** (700, 28px): Top-level screen titles and the strongest ordinary hierarchy.
- **Headline** (600, 24px): Major section and empty-state headings.
- **Title** (500, 19px): Sheet titles, card headings, and local task context.
- **Body** (400, 15px): Instructions, values, descriptions, and standard content.
- **Body Medium** (500, 15px): Buttons, selected controls, and emphasized operational text.
- **Label** (400, 13px): Metadata, supporting labels, and dense list information.
- **Caption** (500, 12px): Compact status, hints, and tertiary information.
- **Overline** (500, 12px, 0.05em tracking): Rare uppercase section markers.

Large timer and step values are specialized instrument readouts, not additions to the general type hierarchy.

### Named Rules

**The Instrument Readout Rule.** Oversized numerals belong only to live measurements such as elapsed time, countdowns, or step totals.

**The Weight Before Size Rule.** Prefer an established weight or role before inventing a new text size.

## Layout

LiftLog uses a four-point spacing rhythm with 16px screen gutters. The most common internal gaps are 8px, 12px, and 16px; top-level screens generally open with 24px vertical breathing room. Dense workout rows stay compact, while standard actions and selection controls use 48px targets; compact fields may reduce to 44px where the flow is already dense.

Screens, fixed footers, and sheets honor safe-area and keyboard insets. The compact layout is portrait-first, while supported tablet widths must gain breathing room or an appropriate platform navigation treatment rather than stretching phone composition unchanged.

**The Training-Reach Rule.** Primary workout actions live where they are easy to reach one-handed and never depend on precision tapping.

**The Four-Point Rhythm Rule.** New spacing should resolve to the existing four-point cadence unless a native inset or measured control requires otherwise.

## Elevation & Depth

LiftLog is structurally flat. Tonal surfaces, contrast, spacing, and quiet borders carry hierarchy. Shadows are sparse and reserved for genuinely elevated elements such as snackbars, dialogs, bottom sheets, floating actions, and switch thumbs; ordinary cards and controls remain flat at rest.

### Shadow Vocabulary

- **Transient Float:** A restrained large shadow used by snackbars while they sit above the active screen.
- **Control Lift:** A small, tight shadow under the switch thumb to separate it from its track.

### Named Rules

**The Flat Until Floating Rule.** If an element does not physically or behaviorally float above the current task, it does not receive a shadow.

## Shapes

Corners are controlled, ergonomic, and functional. Small details use 8px corners, standard fields and containers use 12px, action-heavy cards and buttons use 16px, and sheets use 20px top corners. The radius increases with surface scale without turning the interface soft or playful.

Pills are reserved for compact selections, filters, statuses, segmented choices, and timer triggers. Large surfaces use restrained radii and never become oversized capsules.

**The Functional Curve Rule.** Curvature must support grip, grouping, state, or safe touch geometry; it is not decoration.

## Components

The component system is firm, tactile, and purpose-built. Controls communicate reliability and precision while staying comfortable during active training.

### Buttons

- **Shape:** Controlled 16px corners with a one-pixel border.
- **Primary:** Ignition Orange with Clean White `primary-foreground` text in both appearances; 48px standard height, with 56px large option. The current compact button variant remains 48px to preserve touch comfort.
- **Secondary:** Steel Plate or Clean White surface with a subtle theme border and primary text.
- **Ghost:** Transparent surface for low-emphasis actions.
- **Destructive:** Tinted failure surface and border with semantic red text.
- **State:** Presses reduce opacity and compress to 0.97 on the `press` spring at press-in, releasing from wherever the press reached; disabled and loading states block duplicate action and visibly reduce emphasis.

### Chips

- **Style:** Compact 48px controls, usually pill-shaped, with 16px horizontal padding.
- **State:** Selected chips fill with Ignition Orange and switch to `primary-foreground` text; unselected chips use a quiet tonal surface, border, and muted label.
- **Use:** Filters, compact choices, and selection—not general navigation or large actions.

### Cards / Containers

- **Corner Style:** Standard cards use 12px corners; interactive workout cards commonly use 16px.
- **Background:** Steel Plate in dark appearance and Clean White in light appearance.
- **Shadow Strategy:** Flat at rest; hierarchy comes from surface contrast and border.
- **Border:** A subtle one-pixel theme border.
- **Internal Padding:** Usually 16px, reduced to 12px for dense workout controls.

### Inputs / Fields

- **Style:** Tonal field surface, subtle border, 12px corners, and 48px standard height.
- **Focus:** The border shifts to the `ring` token, without adding glow or layout movement.
- **Error / Disabled:** Errors use the failure border and caption; disabled fields reduce opacity and move text to the muted role.
- **Density:** A 44px compact option supports search and dense flows; the default field is 48px.

### Navigation

LiftLog has no tab bar. Today's page is the root, and every other destination opens from its menu as a pushed screen.

**The One Header Rule.** Every screen uses the native header: the kind of screen as its title ("Active workout", "Exercise") and its menu or main action on the right. Today's timeline is the only screen that draws its own header, and a workout in progress replaces it with the native one.

**The Subject Row Rule.** When a screen is about one named thing, the name sits on the first row below the header in Headline, with that thing's live control (the rest timer) on the right and at most one muted details line beneath. The date, the status and the screen's kind never get a heading of their own there.

### Segmented Controls

A tonal 12px track contains equal-width, minimum-44px targets. A quiet secondary indicator slides on the `snappy` spring and retargets mid-travel; active labels use primary text while inactive labels stay muted.

### Bottom Sheets

Sheets use a Steel Plate or Clean White surface, 20px top corners, a short tonal drag handle, a strong dimmed backdrop, and safe-area-aware footers. Swipe dismissal remains available unless the task has a specific data-loss guard. A button's short action list opens the dropdown menu next to that button; sheets stay for pickers, forms and tools.

### Feedback

Snackbars float above the screen with a restrained shadow, border, and slim Ignition Orange status rail. Set-entry fields animate between neutral, valid, committed, and error tones; a successful save may use one brief spring pulse. Switch thumbs and alert dialogs enter on the `snappy` spring, and dropdown menus unfold from their trigger on the `release` spring; colors and scrims fade, and exits use timing. Haptics reinforce selected high-value actions without becoming constant noise.

## Do's and Don'ts

### Do:

- **Do** keep the common workout action immediate, thumb-reachable, and visually obvious.
- **Do** use Ignition Orange only for action, selection, focus, or meaningful progress.
- **Do** establish hierarchy through warm tonal surfaces, spacing, and subtle borders.
- **Do** use short motion to confirm state changes while preserving a responsive feel.
- **Do** adapt navigation, insets, touch targets, and system behavior to iOS and Android conventions.
- **Do** keep advanced features visually subordinate until the user needs them.

### Don't:

- **Don't** use glossy fitness-marketing treatments, excessive gradients, glassmorphism, or neon palettes.
- **Don't** add gamified, achievement-heavy, or entertainment-first decoration.
- **Don't** turn every content group into an oversized card or every control into a pill.
- **Don't** add shadows to ordinary resting surfaces.
- **Don't** introduce generic corporate-wellness styling or lifestyle-brand imagery.
- **Don't** let animation delay input, obscure state, or compete with the workout.
