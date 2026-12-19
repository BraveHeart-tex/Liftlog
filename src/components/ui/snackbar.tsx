import { Button } from '@/src/components/ui/button';
import { Icon, type IconComponent } from '@/src/components/ui/icon';
import { Text } from '@/src/components/ui/text';
import {
  getSnackbarDragOffset,
  shouldDismissSnackbarOnRelease
} from '@/src/components/ui/snackbar-swipe';
import {
  MOTION_DURATION_MS,
  MOTION_SPRING
} from '@/src/lib/animations/motion.constants';
import { useReducedMotion } from '@/src/lib/animations/use-reduced-motion.hook';
import { cn } from '@/src/lib/utils/cn.utils';
import {
  CircleAlert,
  CircleCheck,
  Info,
  TriangleAlert
} from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Keyboard,
  Platform,
  View
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Reanimated, {
  cancelAnimation,
  Easing as ReanimatedEasing,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming
} from 'react-native-reanimated';
import { runOnJS } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

const DEFAULT_SNACKBAR_DURATION_MS = 4000;
const SNACKBAR_DEDUPLICATION_WINDOW_MS = 1500;
const SNACKBAR_BOTTOM_OFFSET = 48;
const SNACKBAR_KEYBOARD_TRANSITION_MS = 220;
const SNACKBAR_ENTER_DURATION_MS = 240;
const SNACKBAR_EXIT_DURATION_MS = 170;
const SNACKBAR_REDUCED_MOTION_ENTER_DURATION_MS = 120;
const SNACKBAR_REDUCED_MOTION_EXIT_DURATION_MS = 100;
const SNACKBAR_ENTER_OFFSET = 10;
const SNACKBAR_EXIT_OFFSET = 6;
const SNACKBAR_ENTER_EASING = ReanimatedEasing.bezier(0.2, 0.8, 0.2, 1);
const SNACKBAR_EXIT_EASING = ReanimatedEasing.bezier(0.4, 0, 1, 1);
const SNACKBAR_DRAG_EASE_OUT = ReanimatedEasing.bezier(0.23, 1, 0.32, 1);
const SNACKBAR_DISMISS_EXTRA_OFFSET = 24;
const SNACKBAR_FALLBACK_HEIGHT = 56;
const SNACKBAR_DRAG_ACTIVE_OFFSET = 8;

interface SnackbarKeyboardAnimation {
  duration: number;
  easing: (value: number) => number;
}

const FALLBACK_SNACKBAR_KEYBOARD_ANIMATION: SnackbarKeyboardAnimation = {
  duration: SNACKBAR_KEYBOARD_TRANSITION_MS,
  easing: Easing.inOut(Easing.ease)
};

function getSnackbarKeyboardEasing(easing?: string) {
  switch (easing) {
    case 'linear':
      return Easing.linear;
    case 'easeIn':
      return Easing.in(Easing.ease);
    case 'easeOut':
      return Easing.out(Easing.ease);
    case 'easeInEaseOut':
      return Easing.inOut(Easing.ease);
    default:
      return FALLBACK_SNACKBAR_KEYBOARD_ANIMATION.easing;
  }
}

type SnackbarVariant = 'success' | 'info' | 'warning' | 'danger';

interface SnackbarOptions {
  key?: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void | Promise<void>;
  onDismiss?: () => void;
  durationMs?: number;
  variant?: SnackbarVariant;
}

interface SnackbarVariantStyles {
  icon: IconComponent;
  iconContainerClassName: string;
}

const snackbarVariantStyles: Record<SnackbarVariant, SnackbarVariantStyles> = {
  success: {
    icon: CircleCheck,
    iconContainerClassName: 'bg-success/15'
  },
  info: {
    icon: Info,
    iconContainerClassName: 'bg-info/15'
  },
  warning: {
    icon: TriangleAlert,
    iconContainerClassName: 'bg-warning/15'
  },
  danger: {
    icon: CircleAlert,
    iconContainerClassName: 'bg-danger/15'
  }
};

type SnackbarMessage = SnackbarOptions & {
  id: number;
};

interface SnackbarState {
  message: SnackbarMessage | null;
  showSnackbar: (options: SnackbarOptions) => void;
  dismissSnackbar: (key?: string) => void;
  dismissSnackbarForId: (id: number) => void;
}

let nextSnackbarId = 1;
let lastSnackbarSignature: string | null = null;
let lastSnackbarShownAt = 0;

function getSnackbarSignature(options: SnackbarOptions) {
  return JSON.stringify([
    options.variant ?? 'info',
    options.message,
    options.actionLabel ?? ''
  ]);
}

function notifySnackbarDismissed(message: SnackbarMessage) {
  try {
    message.onDismiss?.();
  } catch (error) {
    console.error('Snackbar dismissal callback failed', error);
  }
}

const useSnackbarStore = create<SnackbarState>((set, get) => ({
  message: null,
  showSnackbar: options => {
    const now = Date.now();
    const signature = getSnackbarSignature(options);

    if (
      signature === lastSnackbarSignature &&
      now - lastSnackbarShownAt < SNACKBAR_DEDUPLICATION_WINDOW_MS
    ) {
      return;
    }

    lastSnackbarSignature = signature;
    lastSnackbarShownAt = now;

    const currentMessage = get().message;
    const nextMessage: SnackbarMessage = {
      id: nextSnackbarId++,
      ...options
    };

    set({ message: nextMessage });

    if (currentMessage) {
      notifySnackbarDismissed(currentMessage);
    }
  },
  dismissSnackbar: key => {
    const currentMessage = get().message;

    if (!currentMessage || (key && currentMessage.key !== key)) {
      return;
    }

    set({ message: null });
    notifySnackbarDismissed(currentMessage);
  },
  dismissSnackbarForId: id => {
    const currentMessage = get().message;

    if (!currentMessage || currentMessage.id !== id) {
      return;
    }

    set({ message: null });
    notifySnackbarDismissed(currentMessage);
  }
}));

export function showSnackbar(options: SnackbarOptions) {
  useSnackbarStore.getState().showSnackbar(options);
}

export function dismissSnackbar(key?: string) {
  useSnackbarStore.getState().dismissSnackbar(key);
}

export function SnackbarHost() {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const message = useSnackbarStore(state => state.message);
  const dismissSnackbar = useSnackbarStore(state => state.dismissSnackbar);
  const dismissSnackbarForId = useSnackbarStore(
    state => state.dismissSnackbarForId
  );
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [isActionPending, setIsActionPending] = useState(false);
  const [renderedMessage, setRenderedMessage] =
    useState<SnackbarMessage | null>(message);
  const opacity = useSharedValue(message ? 1 : 0);
  const translateY = useSharedValue(
    reduceMotion ? 0 : message ? 0 : SNACKBAR_ENTER_OFFSET
  );
  const keyboardOffset = useRef(new Animated.Value(0)).current;
  const dragY = useSharedValue(0);
  const dragStartY = useSharedValue(0);
  const snackbarHeight = useSharedValue(SNACKBAR_FALLBACK_HEIGHT);
  const renderedMessageRef = useRef<SnackbarMessage | null>(message);
  const isSwipeDismissingRef = useRef(false);
  const keyboardAnimationRef = useRef<SnackbarKeyboardAnimation>(
    FALLBACK_SNACKBAR_KEYBOARD_ANIMATION
  );
  const lifecycleAnimatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }]
  }));
  const dragAnimatedStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      dragY.value,
      [0, 100],
      [1, 1 / 3],
      Extrapolation.CLAMP
    ),
    transform: [{ translateY: dragY.value }]
  }));

  useEffect(() => {
    const showEvent =
      Platform.OS === 'ios' ? 'keyboardWillChangeFrame' : 'keyboardDidShow';
    const hideEvent =
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSubscription = Keyboard.addListener(showEvent, event => {
      if (Platform.OS === 'ios') {
        keyboardAnimationRef.current = {
          duration:
            typeof event.duration === 'number' && event.duration >= 0
              ? event.duration
              : FALLBACK_SNACKBAR_KEYBOARD_ANIMATION.duration,
          easing: getSnackbarKeyboardEasing(event.easing)
        };
      } else {
        keyboardAnimationRef.current = {
          duration: 0,
          easing: Easing.linear
        };
      }

      setKeyboardHeight(event.endCoordinates.height);
    });
    const hideSubscription = Keyboard.addListener(hideEvent, event => {
      if (Platform.OS === 'ios') {
        keyboardAnimationRef.current = {
          duration:
            typeof event.duration === 'number' && event.duration >= 0
              ? event.duration
              : FALLBACK_SNACKBAR_KEYBOARD_ANIMATION.duration,
          easing: getSnackbarKeyboardEasing(event.easing)
        };
      } else {
        keyboardAnimationRef.current = {
          duration: 0,
          easing: Easing.linear
        };
      }

      setKeyboardHeight(0);
    });

    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  useEffect(() => {
    keyboardOffset.stopAnimation();

    if (reduceMotion || keyboardAnimationRef.current.duration === 0) {
      keyboardOffset.setValue(-keyboardHeight);

      return;
    }

    const animation = Animated.timing(keyboardOffset, {
      toValue: -keyboardHeight,
      ...keyboardAnimationRef.current,
      useNativeDriver: true
    });

    animation.start();

    return () => animation.stop();
  }, [keyboardHeight, keyboardOffset, reduceMotion]);

  const isMessageShown = message !== null;
  const dragGesture = useMemo(() => {
    function dismissFromSwipe() {
      isSwipeDismissingRef.current = true;
      dismissSnackbar();
    }

    return Gesture.Pan()
      .enabled(isMessageShown)
      .activeOffsetY([
        -SNACKBAR_DRAG_ACTIVE_OFFSET,
        SNACKBAR_DRAG_ACTIVE_OFFSET
      ])
      .failOffsetX([-SNACKBAR_DRAG_ACTIVE_OFFSET, SNACKBAR_DRAG_ACTIVE_OFFSET])
      .onBegin(() => {
        cancelAnimation(dragY);
        dragStartY.value = dragY.value;
      })
      .onUpdate(event => {
        dragY.value = getSnackbarDragOffset(
          dragStartY.value + event.translationY,
          snackbarHeight.value
        );
      })
      .onFinalize((event, success) => {
        const position = dragStartY.value + event.translationY;
        const dismissDistance =
          snackbarHeight.value + SNACKBAR_DISMISS_EXTRA_OFFSET;

        if (
          success &&
          shouldDismissSnackbarOnRelease(
            position,
            event.velocityY,
            dismissDistance
          )
        ) {
          if (!reduceMotion) {
            dragY.value = withSpring(Math.max(position, 0) + dismissDistance, {
              ...MOTION_SPRING.release,
              velocity: event.velocityY
            });
          }

          runOnJS(dismissFromSwipe)();

          return;
        }

        dragY.value = reduceMotion
          ? 0
          : withSpring(0, {
              ...MOTION_SPRING.release,
              velocity: event.velocityY
            });
      });
  }, [
    dismissSnackbar,
    dragStartY,
    dragY,
    isMessageShown,
    reduceMotion,
    snackbarHeight
  ]);

  useEffect(() => {
    if (!message) {
      const isSwipeDismissing = isSwipeDismissingRef.current;
      isSwipeDismissingRef.current = false;

      if (reduceMotion) {
        cancelAnimation(dragY);
        dragY.value = 0;
      } else if (!isSwipeDismissing) {
        dragY.value = withTiming(0, {
          duration: MOTION_DURATION_MS.exit,
          easing: SNACKBAR_DRAG_EASE_OUT
        });
      }

      opacity.value = withTiming(
        0,
        {
          duration: reduceMotion
            ? SNACKBAR_REDUCED_MOTION_EXIT_DURATION_MS
            : SNACKBAR_EXIT_DURATION_MS,
          easing: SNACKBAR_EXIT_EASING
        },
        finished => {
          if (finished) {
            runOnJS(clearRenderedMessage)();
          }
        }
      );
      translateY.value = withTiming(reduceMotion ? 0 : SNACKBAR_EXIT_OFFSET, {
        duration: reduceMotion
          ? SNACKBAR_REDUCED_MOTION_EXIT_DURATION_MS
          : SNACKBAR_EXIT_DURATION_MS,
        easing: SNACKBAR_EXIT_EASING
      });

      return;
    }

    const isEntering = renderedMessageRef.current === null;
    renderedMessageRef.current = message;
    setRenderedMessage(message);
    isSwipeDismissingRef.current = false;
    cancelAnimation(dragY);
    dragY.value = reduceMotion ? 0 : withSpring(0, MOTION_SPRING.release);

    if (isEntering) {
      opacity.value = 0;
      translateY.value = reduceMotion ? 0 : SNACKBAR_ENTER_OFFSET;
    }

    opacity.value = withTiming(1, {
      duration: reduceMotion
        ? SNACKBAR_REDUCED_MOTION_ENTER_DURATION_MS
        : SNACKBAR_ENTER_DURATION_MS,
      easing: SNACKBAR_ENTER_EASING
    });
    translateY.value = withTiming(0, {
      duration: reduceMotion
        ? SNACKBAR_REDUCED_MOTION_ENTER_DURATION_MS
        : SNACKBAR_ENTER_DURATION_MS,
      easing: SNACKBAR_ENTER_EASING
    });
  }, [dragY, message, opacity, reduceMotion, translateY]);

  function clearRenderedMessage() {
    if (!useSnackbarStore.getState().message) {
      renderedMessageRef.current = null;
      setRenderedMessage(null);
    }
  }

  useEffect(() => {
    setIsActionPending(false);
  }, [message?.id]);

  useEffect(() => {
    if (!message || message.actionLabel) {
      return;
    }

    const timeoutId = setTimeout(
      () => dismissSnackbarForId(message.id),
      message.durationMs ?? DEFAULT_SNACKBAR_DURATION_MS
    );

    return () => clearTimeout(timeoutId);
  }, [dismissSnackbarForId, message]);

  useEffect(() => {
    if (!message) {
      return;
    }

    const messageId = message.id;
    const announcement = [message.message, message.actionLabel]
      .filter(Boolean)
      .join('. ');
    const timeoutId = setTimeout(() => {
      if (useSnackbarStore.getState().message?.id !== messageId) {
        return;
      }

      AccessibilityInfo.announceForAccessibility(announcement);
    }, 0);

    return () => clearTimeout(timeoutId);
  }, [message]);

  const handleAction = async () => {
    if (!renderedMessage || isActionPending) {
      return;
    }

    if (!renderedMessage.onAction) {
      dismissSnackbar();

      return;
    }

    const messageId = renderedMessage.id;
    setIsActionPending(true);

    try {
      await renderedMessage.onAction();

      dismissSnackbarForId(messageId);
    } catch (error) {
      console.error('Snackbar action failed', error);
    } finally {
      setIsActionPending(false);
    }
  };

  if (!renderedMessage) {
    return null;
  }

  const variant = renderedMessage.variant ?? 'info';
  const variantStyles = snackbarVariantStyles[variant];
  const StatusIcon = variantStyles.icon;
  const isUrgent = variant === 'danger' || variant === 'warning';

  return (
    <View
      pointerEvents="box-none"
      className="absolute inset-x-0 z-50 px-4"
      style={{ bottom: insets.bottom + SNACKBAR_BOTTOM_OFFSET }}
    >
      <Animated.View
        pointerEvents="box-none"
        style={{ transform: [{ translateY: keyboardOffset }] }}
      >
        <Reanimated.View style={dragAnimatedStyle}>
          <Reanimated.View style={lifecycleAnimatedStyle}>
            <View
              onLayout={event => {
                snackbarHeight.value = Math.max(
                  event.nativeEvent.layout.height,
                  SNACKBAR_FALLBACK_HEIGHT
                );
              }}
              accessibilityLiveRegion={isUrgent ? 'assertive' : 'polite'}
              accessibilityRole={isUrgent ? 'alert' : undefined}
              className="border-border bg-popover min-h-14 w-full flex-row items-center gap-2.5 rounded-md border py-1.5 pr-2 pl-3.5 shadow-xl"
            >
              <GestureDetector gesture={dragGesture}>
                <View className="min-w-0 flex-1 flex-row items-center gap-2.5">
                  <View
                    className={cn(
                      'h-8 w-8 shrink-0 items-center justify-center rounded-full',
                      variantStyles.iconContainerClassName
                    )}
                  >
                    <Icon as={StatusIcon} size="sm" tone={variant} />
                  </View>
                  <Text
                    variant="body"
                    className="min-w-0 flex-1"
                    numberOfLines={2}
                  >
                    {renderedMessage.message}
                  </Text>
                </View>
              </GestureDetector>

              {renderedMessage.actionLabel ? (
                <Button
                  variant="ghost"
                  size="sm"
                  className="min-h-11 min-w-11 shrink-0 rounded-[10px] px-2.5"
                  textClassName="text-primary-text"
                  accessibilityLabel={
                    isActionPending ? 'Retrying' : renderedMessage.actionLabel
                  }
                  loading={isActionPending}
                  loadingLabel="Retrying"
                  onPress={handleAction}
                >
                  {renderedMessage.actionLabel}
                </Button>
              ) : null}
            </View>
          </Reanimated.View>
        </Reanimated.View>
      </Animated.View>
    </View>
  );
}
