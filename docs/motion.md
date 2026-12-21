# Motion

Read this when adding or changing animation, gestures, transitions or haptics. [Reduced motion](reduced-motion.md) governs how each rule degrades. Tokens live in `src/lib/animations/motion.constants.ts`; haptics in `src/lib/haptics/haptics.ts`.

LiftLog moves like well-made equipment: it answers at the touch, carries the user's momentum, and stays quiet during a set. Motion is fast and confident in ordinary use and spends its personality only on milestones.

## Principles

1. **Answer at the touch.** Feedback starts on press-in, on the UI thread, within one frame. Do: `Button` compresses on press-in with `press`. Don't: wait for a database write before acknowledging a press.
2. **The finger owns it.** While touched, content tracks 1:1; on release it continues with the finger's velocity; past a limit it rubber-bands. Do: the snackbar follows the thumb and leaves at release speed. Don't: a swipe that stops dead at its edge, or a release that restarts at zero speed.
3. **Anything moving can be caught.** Every animation retargets from its current position and velocity; no input waits for an animation to end. Do: a switch toggled twice reverses mid-travel. Don't: `entering`/`exiting` on something the user can reopen within its exit time.
4. **Things come from where they live.** Pushes from the right, modals and sheets from the bottom, menus from their trigger, dialogs in place, new set rows from below, a removed row closes the gap. Don't: a screen using a different transition than its siblings.
5. **Quiet on the floor, loud at the milestone.** High-frequency logging gets one brief, bounce-free confirmation; bounce and choreography are reserved for the signature moments. Don't: bounce on every set row, or animate values the user must read instantly.
6. **Every haptic has a picture.** A haptic fires in the same frame as a visible change, means one thing, and never repeats faster than the eye can follow.

## Tokens

Springs use Reanimated's physics form with `mass: 1`, converted from duration `d` (s) and bounce `b`: `stiffness = (2π/d)²`, `damping = 4π(1 - b)/d` (damping ratio `1 - b`). The duration form re-solves stiffness from the initial velocity, so a fling would change the spring's material.

| Token        | d / b             | Config                                                       | Use                                                                               |
| ------------ | ----------------- | ------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| `press`      | 0.15 / ratio 0.86 | `{ mass: 1, stiffness: 1755, damping: 72 }`                  | press scale, switch thumb squash, reorder lift and drop                           |
| `snappy`     | 0.35 / 0.15       | `{ mass: 1, stiffness: 322, damping: 30.5 }`                 | switch thumb, segmented indicator, dialog enter, calendar selection, check settle |
| `smooth`     | 0.45 / 0          | `{ mass: 1, stiffness: 195, damping: 27.9 }`                 | layout reflow, list insert and remove, snackbar enter                             |
| `release`    | 0.40 / 0.20       | `{ mass: 1, stiffness: 247, damping: 25.1 }` plus `velocity` | every settle after a drag: sheet, snackbar, swipe row, reorder drop; menu enter   |
| `emphasized` | 0.50 / 0.30       | `{ mass: 1, stiffness: 158, damping: 17.6 }`                 | signature moments only                                                            |

Timing, only where a spring is wrong:

- Fade: opacity or color only, 150 ms in, 120 ms out, `MOTION_EASE_OUT` (`Easing.bezier(0.23, 1, 0.32, 1)`). Crossfades, tone colors, scrims.
- Menu enter fade: `MOTION_DURATION_MS.menuEnterFade` (120 ms), same curve. Makes a dropdown menu opaque before it is half grown.
- Exit: an element leaving for good, `MOTION_DURATION_MS.exit` (160 ms), same curve. Exits are faster than entries.
- Linear: values bound to time (rest timer ring, progress), never UI movement.

No raw spring or timing config outside the tokens. No bounce on a tap that has no momentum. A token's duration never schedules user-facing work.

## Haptics

Every haptic plays through a semantic helper in
[`src/lib/haptics/haptics.ts`](../src/lib/haptics/haptics.ts); no other module
imports `expo-haptics`. Each event plays one feedback with one meaning. On
Android each helper uses the system haptic path (`performAndroidHapticsAsync`),
which honors the system touch-feedback setting, so the app has no haptics
setting of its own.

| Event                                              | Helper                     | iOS                    | Android                                                 |
| -------------------------------------------------- | -------------------------- | ---------------------- | ------------------------------------------------------- |
| Selection tick: segment, chart point, reorder slot | `triggerHapticSelection`   | `selectionAsync`       | `Segment_Tick`; `Segment_Frequent_Tick` while scrubbing |
| Toggle                                             | `triggerHapticToggle`      | `selectionAsync`       | `Toggle_On` / `Toggle_Off`                              |
| Gesture threshold armed                            | `triggerHapticThreshold`   | impact `Rigid`         | `Context_Click`                                         |
| Drag pickup / drop                                 | `triggerHapticDragStart`   | impact `Medium`        | `Drag_Start`                                            |
|                                                    | `triggerHapticDragEnd`     | impact `Light`         | `Gesture_End`                                           |
| Set commit, exercise added                         | `triggerHapticCommit`      | impact `Light`         | `Confirm`                                               |
| Personal record, workout finished, save            | `triggerHapticSuccess`     | notification `Success` | `Confirm`                                               |
| Destructive confirmed, discard                     | `triggerHapticDestructive` | notification `Warning` | `Reject`                                                |
| Start workout, enter edit mode                     | `triggerHapticStart`       | impact `Medium`        | `Long_Press`                                            |

- A set commit that is also a personal record plays only the success feedback.
- The switch plays the toggle haptic; pausing, resuming and cancelling the rest
  timer are toggles too.
- Rest timer completion keeps its alarm pattern so it is felt in a pocket:
  `triggerHapticAlarm` (notification `Warning`), then `triggerHapticAlarmPulse`
  (impact `Heavy`) at 200 and 400 ms. Both drive the vibration motor on every
  platform.
- A haptic fires in the same frame as the visible change it confirms, once per
  user action, never on keyboard input, programmatic changes or screen
  transitions.
- `triggerHapticSelection` plays at most one tick per 40 ms.
- Haptic feel is a device check on hardware; the emulator has no actuator.

## Gestures

- Gesture Handler with Reanimated worklets; no `PanResponder`.
- Track 1:1 while the finger is down; no animation during the drag.
- On `onBegin`, cancel the running animation and start from the current value, so an in-flight settle can be caught.
- Past a limit, rubber-band: `limit + (1 - 1 / (over * 0.55 / size + 1)) * size`, where `size` is the element's extent along the axis.
- On release, decide by projection: `projected = x + (velocity / 1000) * rate / (1 - rate)`, velocity in px/s, `rate` 0.998 for free content and 0.99 for short-travel controls (snackbar, swipe rows). Snap to the target nearest `projected`.
- Settle with `release` and the gesture's `velocityX`/`velocityY` (px/s, the unit Reanimated expects).
- A cancelled gesture returns to its origin with `release` and the current velocity.

## Transitions

- Screens: push `slide_from_right`, modal `slide_from_bottom`, set explicitly on every stack screen; `'none'` under Reduce Motion.
- Bottom sheets: shared `animationConfigs` from `release` with `overshootClamping`, so release velocity carries through on both platforms and an open never rises past its snap point.
- Dropdown menu: unfolds from the trigger corner like an iOS pull-down menu, scale 0.4 to 1 with `release` (slight overshoot) and opacity over `menuEnterFade`; scrim fades; exit shrinks toward the trigger to 0.7 with the exit timing. The menu stays mounted while its trigger is on screen; the trigger's tap measures, places and animates it on the UI thread, and React hears of an open or close only after the fade, since its render would hold the first frames. A menu that fits on neither side is moved onto the screen and still grows from its trigger.
- Alert dialog: in place, scale 0.94 to 1 with `snappy`; scrim fades; exit timing.
- Snackbar: rises 10 px with `smooth`; leaves down with the exit timing or the swipe's velocity.
- Lists: insert fades in from 8 px below with `smooth`; remove fades with the exit timing; neighbours reflow with `LinearTransition.springify()` at `smooth`; reorder lifts with `press` to scale 1.03, neighbours shift with `smooth`, drop settles with `release`.

## Signature moments

Times count from the frame the triggering state lands. Each degrades to its final state plus its haptic under Reduce Motion.

- **Set commit.** Commit haptic; field and save surfaces change tone with the fade timing, directly between the two tones; the check settles from scale 0.8 with `snappy`. Nothing else moves.
- **Personal record.** Replaces the set commit moment for that set: success haptic only; a compact PR mark enters at the row's trailing edge, scale 0.6 to 1 with `emphasized` and opacity with the fade timing, and stays. Nothing else moves. No sound.
- **Rest timer completion.** At 0 ms, with the existing sound and warning haptic, the countdown pulses to scale 1.04 with `emphasized`, turning back with `smooth` at the first impact; at 200 and 400 ms, with each heavy impact, the ring dims to 0.6 and back with the fade timing. An open rest timer sheet holds the countdown at 0:00 for 1 s so the beats stay visible, then shows the idle content; under Reduce Motion the idle content returns at once.
- **Workout finished.** Standard navigation back to Today; the finished workout enters at the top of the timeline from 12 px above with `smooth`, its values shown at once; older entries reflow with `smooth`.

## Reduced motion

| Token                                       | Reduced                                                                                         |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `press`                                     | no scale; pressed opacity remains                                                               |
| `snappy`, `smooth`, `release`, `emphasized` | direct assignment of the final value                                                            |
| Fade                                        | direct assignment, except the snackbar and scrims, which keep an opacity fade of at most 120 ms |
| Gestures                                    | still track 1:1; settles are direct                                                             |
| Haptics, sound                              | unchanged                                                                                       |
