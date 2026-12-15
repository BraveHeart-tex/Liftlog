# Bottom sheets

Read this when changing a Gorhom bottom sheet, its keyboard behavior, local state, list structure, or safe-area spacing.

## Choose the sheet shape

- Sheets hold pickers, forms and tools. A button's short action list opens the shared dropdown menu (`ActionMenu`) next to the button. A question the user must answer before continuing is an [alert dialog](#alert-dialogs).
- Dynamic sizing is for variable-height content. Use interactive keyboard behavior and omit `snapPoints`.
- Fixed or list sheets use `snapPoints` with `keyboardBehavior="extend"`. This keeps keyboard height from stacking; do not combine snap points with `interactive`.
- Use bottom-sheet-aware inputs. A plain React Native `TextInput` needs Android verification.

## State and structure

- Keep draft, search, filter, and pending state inside the sheet content. The parent controls visibility and receives committed values.
- Keep `BottomSheetFlatList` as a direct sheet child; wrappers break scrolling. The shared primitive owns the required structure.
- The shared `BottomSheet` counts open sheets; while any is open, `BottomSheetAccessibilityBoundary` in the common providers hides the app content from assistive technologies. An open dropdown menu counts as an open sheet here. Sheets, dropdown menus and the snackbar render outside it. Keep `collapsable={false}` on every such boundary: without it the app crashes on Android when the boundary toggles during navigation. Present sheets only through the shared wrapper.
- Android Back dismisses the most recently opened bottom sheet through its usual dismissal path. When all sheets are closed, Back resumes normal navigation.
- Keep footers reachable while the keyboard is open. Use `BottomSheetSafeContent` for compact static content and `BottomSheetSafeFooter` for action rows.

## Safe-area spacing

- `BottomSheetSafeContent` and `BottomSheetSafeFooter` provide the compact `pb-safe-offset-2` baseline.
- Use `BottomSheetContent` for scrollable content; it provides `pb-safe-offset-4`.
- Preserve feature-specific top spacing with `pt-*` and gaps. Change the bottom offset only when bottom clearance itself needs to differ.

## Alert dialogs

- Ask through `confirmDialog()`; a question with more than two answers composes `AlertDialog` from `src/components/ui/alert-dialog.tsx` with its own `Button`s.
- A dialog closes through one of its buttons or Android Back, never by tapping outside it.
- Dialogs portal into `AlertDialogHost`, mounted last in the common providers, so they cover open sheets. `AlertDialogAccessibilityBoundary` hides the app and any open sheet from assistive technologies while a dialog is open.
