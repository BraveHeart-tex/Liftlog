// The dropdown menu's UI-thread state machine: it measures, places and
// animates the menu in worklets, and tells React of an open or close only once
// the fade has finished. See docs/motion.md#transitions.
import {
  placeMenu,
  type MenuPlacement,
  type MenuPlacementOptions,
  type MenuSize
} from '@/src/components/ui/dropdown-menu-placement';
import {
  MOTION_DURATION_MS,
  MOTION_EASE_OUT,
  MOTION_SPRING
} from '@/src/lib/animations/motion.constants';
import { useReducedMotion } from '@/src/lib/animations/use-reduced-motion.hook';
import { useCallback, useEffect } from 'react';
import { BackHandler, type View } from 'react-native';
import type Animated from 'react-native-reanimated';
import {
  measure,
  useAnimatedRef,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming
} from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';

// The menu unfolds out of its trigger like an iOS pull-down menu: it scales from
// the trigger's corner on the `release` spring, settling with a slight
// overshoot, while a short fade makes it opaque before it is half grown. It
// shrinks back toward the trigger as it leaves, faster than it arrives, and a
// reopen turns it around from wherever it is.
const MENU_ENTER_SCALE = 0.4;
const MENU_EXIT_SCALE = 0.7;
// A closed menu moves out of the window, so it takes no touches without a
// React render to change its pointer events.
const HIDDEN_OFFSET = -100_000;

export type DropdownMenuMotion = ReturnType<typeof useDropdownMenuMotion>;

export function useDropdownMenuMotion(setIsOpen: (isOpen: boolean) => void) {
  const reduceMotion = useReducedMotion();
  const triggerRef = useAnimatedRef<Animated.View>();
  const layerRef = useAnimatedRef<View>();
  const menuSize = useSharedValue<MenuSize>({ width: 0, height: 0 });
  const options = useSharedValue<MenuPlacementOptions>({
    align: 'end',
    sideOffset: 4,
    insets: { top: 0, bottom: 0, left: 0, right: 0 }
  });
  const placement = useSharedValue<MenuPlacement>({
    left: 0,
    top: 0,
    originX: 0,
    originY: 0
  });
  const scale = useSharedValue(MENU_ENTER_SCALE);
  const opacity = useSharedValue(0);
  const scrimOpacity = useSharedValue(0);
  const isOpenOnUI = useSharedValue(false);
  const reduceMotionOnUI = useSharedValue(reduceMotion);

  useEffect(() => {
    reduceMotionOnUI.set(reduceMotion);
  }, [reduceMotion, reduceMotionOnUI]);

  // Runs on the UI thread, from the trigger's tap or from a React press.
  const show = () => {
    'worklet';

    if (isOpenOnUI.get()) {
      return;
    }

    const trigger = measure(triggerRef);
    const layer = measure(layerRef);

    if (!trigger || !layer) {
      return;
    }

    placement.set(
      placeMenu(
        {
          x: trigger.pageX - layer.pageX,
          y: trigger.pageY - layer.pageY,
          width: trigger.width,
          height: trigger.height
        },
        menuSize.get(),
        layer,
        options.get()
      )
    );
    isOpenOnUI.set(true);

    if (reduceMotionOnUI.get()) {
      scale.set(1);
      opacity.set(1);
      scrimOpacity.set(1);
      scheduleOnRN(setIsOpen, true);
    } else {
      if (opacity.get() === 0) {
        scale.set(MENU_ENTER_SCALE);
      }

      scale.set(withSpring(1, MOTION_SPRING.release));
      opacity.set(
        withTiming(
          1,
          {
            duration: MOTION_DURATION_MS.menuEnterFade,
            easing: MOTION_EASE_OUT
          },
          finished => {
            if (finished) {
              scheduleOnRN(setIsOpen, true);
            }
          }
        )
      );
      scrimOpacity.set(
        withTiming(1, {
          duration: MOTION_DURATION_MS.standard,
          easing: MOTION_EASE_OUT
        })
      );
    }
  };

  const hide = useCallback(() => {
    'worklet';

    if (!isOpenOnUI.get()) {
      return;
    }

    isOpenOnUI.set(false);

    if (reduceMotionOnUI.get()) {
      opacity.set(0);
      scrimOpacity.set(0);
      scheduleOnRN(setIsOpen, false);
    } else {
      const exit = {
        duration: MOTION_DURATION_MS.exit,
        easing: MOTION_EASE_OUT
      };

      scale.set(withTiming(MENU_EXIT_SCALE, exit));
      opacity.set(
        withTiming(0, exit, finished => {
          if (finished) {
            scheduleOnRN(setIsOpen, false);
          }
        })
      );
      scrimOpacity.set(withTiming(0, exit));
    }
  }, [isOpenOnUI, opacity, reduceMotionOnUI, scale, scrimOpacity, setIsOpen]);

  // Back reads the UI thread's state, so it closes a menu React has not yet
  // heard about.
  useEffect(() => {
    const backHandler = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        if (!isOpenOnUI.get()) {
          return false;
        }

        scheduleOnUI(hide);

        return true;
      }
    );

    return () => backHandler.remove();
  }, [hide, isOpenOnUI]);

  const layerStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateX: !isOpenOnUI.get() && opacity.get() === 0 ? HIDDEN_OFFSET : 0
      }
    ]
  }));
  const scrimStyle = useAnimatedStyle(() => ({
    opacity: scrimOpacity.get()
  }));
  const menuStyle = useAnimatedStyle(() => {
    const value = scale.get();
    const { left, top, originX, originY } = placement.get();

    return {
      opacity: opacity.get(),
      transform: [
        { translateX: left + originX * (1 - value) },
        { translateY: top + originY * (1 - value) },
        { scale: value }
      ]
    };
  });

  return {
    triggerRef,
    layerRef,
    menuSize,
    options,
    show,
    hide,
    layerStyle,
    scrimStyle,
    menuStyle
  };
}
