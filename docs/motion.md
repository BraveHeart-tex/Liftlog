# Motion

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
