// Adapted from React Native Reusables' alert-dialog (reactnativereusables.com),
// trimmed to the parts the app uses. Each part renders a project component through
// `asChild`, so NativeWind styles stay in project code.
import {
  confirmDialog,
  dismissDialog,
  registerOpenAlertDialog,
  resolveDialog,
  showDialog,
  useAlertDialogStore,
  useIsAnyAlertDialogOpen
} from '@/src/components/ui/alert-dialog.store';
import { Button } from '@/src/components/ui/button';
import { Text } from '@/src/components/ui/text';
import {
  MOTION_DURATION_MS,
  MOTION_SPRING
} from '@/src/lib/animations/motion.constants';
import { useReducedMotion } from '@/src/lib/animations/use-reduced-motion.hook';
import {
  Content as AlertDialogPrimitiveContent,
  Description as AlertDialogPrimitiveDescription,
  Overlay as AlertDialogPrimitiveOverlay,
  Portal as AlertDialogPrimitivePortal,
  Root as AlertDialogPrimitiveRoot,
  Title as AlertDialogPrimitiveTitle
} from '@rn-primitives/alert-dialog';
import { PortalHost } from '@rn-primitives/portal';
import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useState,
  type ReactNode
} from 'react';
import { Keyboard, Platform, ScrollView, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming
} from 'react-native-reanimated';
import { FullWindowOverlay as NativeFullWindowOverlay } from 'react-native-screens';
import { scheduleOnRN } from 'react-native-worklets';

export type {
  ConfirmDialogOptions,
  ShowDialogOptions
} from '@/src/components/ui/alert-dialog.store';

export { confirmDialog, dismissDialog, showDialog };

const ALERT_DIALOG_PORTAL_HOST = 'alert-dialog';

const FullWindowOverlay =
  Platform.OS === 'ios' ? NativeFullWindowOverlay : Fragment;

// Same motion as the dropdown menu, scaled from the center: a dialog answers a
// question, not a trigger, so it has no corner to grow from.
const DIALOG_EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const DIALOG_ENTER_SCALE = 0.94;
const DIALOG_EXIT_SCALE = 0.97;

interface AlertDialogProps {
  isOpen: boolean;
  title: string;
  message?: string;
  /** Runs on Android Back and the iOS escape gesture. */
  onCancel: () => void;
  /**
   * The answers, as `Button`s that close the dialog themselves. The primitive's
   * `Action` reports a close before its own press, which reads as a cancel.
   */
  children: ReactNode;
}

interface AlertDialogSurfaceProps {
  isOpen: boolean;
  title: string;
  message?: string;
  onExited: () => void;
  children: ReactNode;
}

// Opacity fades and scale enters on the `snappy` spring; both retarget from
// where they are, so a dialog reopened while it leaves turns around in place.
// It stays mounted until the exit finishes: Reanimated's `exiting` drops this
// subtree in a single frame on Android.
function AlertDialogSurface({
  isOpen,
  title,
  message,
  onExited,
  children
}: AlertDialogSurfaceProps) {
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(0);
  const scaleProgress = useSharedValue(0);
  // The answer can change what the caller passes while the dialog leaves.
  const [content] = useState({ title, message });

  useLayoutEffect(() => {
    if (reduceMotion) {
      progress.set(isOpen ? 1 : 0);
      scaleProgress.set(isOpen ? 1 : 0);

      if (!isOpen) {
        onExited();
      }

      return;
    }

    const fade = {
      duration: isOpen ? MOTION_DURATION_MS.standard : MOTION_DURATION_MS.exit,
      easing: DIALOG_EASE_OUT
    };

    scaleProgress.set(
      isOpen ? withSpring(1, MOTION_SPRING.snappy) : withTiming(0, fade)
    );
    progress.set(
      withTiming(isOpen ? 1 : 0, fade, finished => {
        'worklet';

        if (finished && !isOpen) {
          scheduleOnRN(onExited);
        }
      })
    );
  }, [isOpen, onExited, progress, reduceMotion, scaleProgress]);

  const hiddenScale = isOpen ? DIALOG_ENTER_SCALE : DIALOG_EXIT_SCALE;
  const scrimStyle = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const dialogStyle = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [
      { scale: hiddenScale + (1 - hiddenScale) * scaleProgress.get() }
    ]
  }));

  return (
    <AlertDialogPrimitiveOverlay asChild>
      <View
        className="p-safe-offset-6 absolute inset-0 items-center justify-center"
        pointerEvents={isOpen ? 'auto' : 'none'}
        onStartShouldSetResponder={() => true}
      >
        <Animated.View
          pointerEvents="none"
          className="bg-background/75 absolute inset-0"
          style={scrimStyle}
        />
        <AlertDialogPrimitiveContent asChild>
          <Animated.View
            className="border-border bg-popover max-h-full w-full max-w-md gap-5 rounded-xl border p-5 shadow-xl"
            style={dialogStyle}
          >
            <ScrollView className="shrink grow-0">
              <AlertDialogPrimitiveTitle asChild>
                <Text variant="h3">{content.title}</Text>
              </AlertDialogPrimitiveTitle>
              {content.message ? (
                <AlertDialogPrimitiveDescription asChild>
                  <Text variant="small" tone="muted" className="mt-2">
                    {content.message}
                  </Text>
                </AlertDialogPrimitiveDescription>
              ) : null}
            </ScrollView>
            {children}
          </Animated.View>
        </AlertDialogPrimitiveContent>
      </View>
    </AlertDialogPrimitiveOverlay>
  );
}

export function AlertDialog({
  isOpen,
  title,
  message,
  onCancel,
  children
}: AlertDialogProps) {
  const [isMounted, setIsMounted] = useState(isOpen);
  const handleExited = useCallback(() => setIsMounted(false), []);

  if (isOpen && !isMounted) {
    setIsMounted(true);
  }

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    Keyboard.dismiss();

    return registerOpenAlertDialog();
  }, [isOpen]);

  const handleOpenChange = (open: boolean) => {
    if (!open) {
      onCancel();
    }
  };

  return (
    <AlertDialogPrimitiveRoot
      asChild
      open={isMounted}
      onOpenChange={handleOpenChange}
    >
      <AlertDialogPrimitivePortal hostName={ALERT_DIALOG_PORTAL_HOST}>
        <FullWindowOverlay>
          <AlertDialogSurface
            isOpen={isOpen}
            title={title}
            message={message}
            onExited={handleExited}
          >
            {children}
          </AlertDialogSurface>
        </FullWindowOverlay>
      </AlertDialogPrimitivePortal>
    </AlertDialogPrimitiveRoot>
  );
}

// `aria-modal` reaches iOS only: hide the app and any open sheet behind a dialog
// from assistive technologies. `AlertDialogHost` renders outside this boundary.
// `collapsable={false}`: see `BottomSheetAccessibilityBoundary`.
export function AlertDialogAccessibilityBoundary({
  children
}: {
  children: ReactNode;
}) {
  const isAnyAlertDialogOpen = useIsAnyAlertDialogOpen();

  return (
    <View
      className="flex-1"
      collapsable={false}
      accessibilityElementsHidden={isAnyAlertDialogOpen}
      importantForAccessibility={
        isAnyAlertDialogOpen ? 'no-hide-descendants' : 'auto'
      }
    >
      {children}
    </View>
  );
}

function RequestedAlertDialog() {
  const openRequest = useAlertDialogStore(state => state.request);
  const [request, setRequest] = useState(openRequest);

  // Keep the answered request on screen while its dialog leaves.
  if (openRequest && openRequest !== request) {
    setRequest(openRequest);
  }

  if (!request) {
    return null;
  }

  return (
    <AlertDialog
      key={request.id}
      isOpen={openRequest === request}
      title={request.title}
      message={request.message}
      onCancel={() => resolveDialog(request.id, false)}
    >
      <View className="flex-row gap-3">
        {request.kind === 'confirm' ? (
          <Button
            variant="secondary"
            size="sm"
            containerClassName="flex-1"
            onPress={() => resolveDialog(request.id, false)}
          >
            {request.cancelLabel}
          </Button>
        ) : null}
        <Button
          variant={request.destructive ? 'destructive' : 'primary'}
          size="sm"
          containerClassName="flex-1"
          onPress={() => resolveDialog(request.id, true)}
        >
          {request.confirmLabel}
        </Button>
      </View>
    </AlertDialog>
  );
}

/** Renders every alert dialog; mount it last so dialogs cover open sheets. */
export function AlertDialogHost() {
  return (
    <>
      <RequestedAlertDialog />
      <PortalHost name={ALERT_DIALOG_PORTAL_HOST} />
    </>
  );
}
