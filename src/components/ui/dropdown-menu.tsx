// A dropdown menu that opens on the UI thread. The menu stays mounted, hidden,
// while its trigger is on screen, so a tap needs no React render before the
// first frame: the trigger's tap gesture measures, places and animates the menu
// in a worklet. React learns that it opened or closed only once the fade has
// finished, for focus and the accessibility boundary: its render would hold the
// UI thread's first frames. See docs/motion.md#transitions.
import { registerOpenSheet } from '@/src/components/ui/bottom-sheet.store';
import type {
  MenuAlign,
  MenuInsets
} from '@/src/components/ui/dropdown-menu-placement';
import {
  useDropdownMenuMotion,
  type DropdownMenuMotion
} from '@/src/components/ui/use-dropdown-menu-motion.hook';
import { cn } from '@/src/lib/utils/cn.utils';
import { Portal } from '@rn-primitives/portal';
import {
  cloneElement,
  createContext,
  Fragment,
  use,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
  type RefObject
} from 'react';
import {
  AccessibilityInfo,
  findNodeHandle,
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type AccessibilityState,
  type GestureResponderEvent
} from 'react-native';
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView
} from 'react-native-gesture-handler';
import Animated, { type AnimatedRef } from 'react-native-reanimated';
import { FullWindowOverlay as NativeFullWindowOverlay } from 'react-native-screens';
import { scheduleOnUI } from 'react-native-worklets';

const NO_INSETS: MenuInsets = { top: 0, bottom: 0, left: 0, right: 0 };

const FullWindowOverlay =
  Platform.OS === 'ios' ? NativeFullWindowOverlay : Fragment;

// Gestures inside iOS's full-window overlay need a root of their own.
function OverlayGestureRoot({ children }: { children: ReactNode }) {
  return Platform.OS === 'ios' ? (
    <GestureHandlerRootView
      style={StyleSheet.absoluteFill}
      pointerEvents="box-none"
    >
      {children}
    </GestureHandlerRootView>
  ) : (
    children
  );
}

interface MenuContextValue {
  isOpen: boolean;
  menuRef: RefObject<View | null>;
  motion: DropdownMenuMotion;
}

const MenuContext = createContext<MenuContextValue | null>(null);

function useMenuContext() {
  const context = use(MenuContext);

  if (!context) {
    throw new Error(
      'Dropdown menu parts must be rendered inside DropdownMenu.'
    );
  }

  return context;
}

export function DropdownMenu({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<View>(null);
  const motion = useDropdownMenuMotion(setIsOpen);

  useEffect(() => {
    if (isOpen) {
      return registerOpenSheet();
    }
  }, [isOpen]);

  return (
    <MenuContext value={{ isOpen, menuRef, motion }}>{children}</MenuContext>
  );
}

// Moves screen reader focus into the menu as it opens and back to the trigger
// as it closes.
function useMenuAccessibilityFocus(
  isOpen: boolean,
  menuRef: RefObject<View | null>,
  triggerRef: AnimatedRef<Animated.View>
) {
  const wasOpen = useRef(isOpen);

  useEffect(() => {
    const hasChanged = wasOpen.current !== isOpen;

    wasOpen.current = isOpen;

    if (!hasChanged) {
      return;
    }

    const target = isOpen ? menuRef.current : triggerRef.current;
    const timeout = setTimeout(() => {
      const node = target ? findNodeHandle(target) : null;

      if (node != null) {
        AccessibilityInfo.setAccessibilityFocus(node);
      }
    }, 50);

    return () => clearTimeout(timeout);
  }, [isOpen, menuRef, triggerRef]);
}

type TriggerChildProps = {
  accessibilityState?: AccessibilityState;
  disabled?: boolean | null;
  onPress?: (event: GestureResponderEvent) => void;
};

export function DropdownMenuTrigger({
  children
}: {
  children: ReactElement<TriggerChildProps>;
}) {
  const {
    isOpen,
    menuRef,
    motion: { triggerRef, show }
  } = useMenuContext();

  useMenuAccessibilityFocus(isOpen, menuRef, triggerRef);

  // The tap opens the menu on the UI thread. The child's own press stays as
  // the path for screen readers and hardware keys; `show` ignores a second
  // open, so a tap that also reaches it opens the menu once.
  const tap = Gesture.Tap()
    .enabled(!children.props.disabled)
    .onEnd((_event, success) => {
      if (success) {
        show();
      }
    });

  return (
    <GestureDetector gesture={tap}>
      <Animated.View ref={triggerRef} collapsable={false}>
        {cloneElement(children, {
          accessibilityState: {
            ...children.props.accessibilityState,
            expanded: isOpen
          },
          onPress: (event: GestureResponderEvent) => {
            scheduleOnUI(show);
            children.props.onPress?.(event);
          }
        })}
      </Animated.View>
    </GestureDetector>
  );
}

type DropdownMenuContentProps = {
  children: ReactNode;
  className?: string;
  align?: MenuAlign;
  sideOffset?: number;
  insets?: MenuInsets;
};

export function DropdownMenuContent({
  children,
  className,
  align = 'end',
  sideOffset = 4,
  insets = NO_INSETS
}: DropdownMenuContentProps) {
  const context = useMenuContext();
  const {
    isOpen,
    menuRef,
    motion: {
      layerRef,
      menuSize,
      options,
      hide,
      layerStyle,
      scrimStyle,
      menuStyle
    }
  } = context;
  const portalName = useId();
  const window = useWindowDimensions();

  useLayoutEffect(() => {
    options.set({ align, sideOffset, insets });
  }, [align, insets, options, sideOffset]);

  // A tap outside closes the menu as the finger lands.
  const dismiss = Gesture.Tap().onBegin(() => {
    hide();
  });

  // The portal renders at the root host, outside this menu's context.
  return (
    <Portal name={portalName}>
      <MenuContext value={context}>
        <FullWindowOverlay>
          <OverlayGestureRoot>
            <View
              ref={layerRef}
              collapsable={false}
              pointerEvents="box-none"
              style={StyleSheet.absoluteFill}
            >
              <Animated.View
                accessibilityElementsHidden={!isOpen}
                importantForAccessibility={
                  isOpen ? 'auto' : 'no-hide-descendants'
                }
                style={[StyleSheet.absoluteFill, layerStyle]}
              >
                <GestureDetector gesture={dismiss}>
                  <Animated.View
                    accessible={false}
                    className="bg-background/60 absolute inset-0"
                    style={scrimStyle}
                  />
                </GestureDetector>
                <Animated.View
                  ref={menuRef}
                  aria-modal
                  role="menu"
                  className={cn(
                    'border-border bg-popover absolute top-0 left-0 rounded-xl border shadow-xl',
                    className
                  )}
                  style={[
                    { maxWidth: window.width - insets.left - insets.right },
                    menuStyle
                  ]}
                  onAccessibilityEscape={() => scheduleOnUI(hide)}
                  onLayout={event => {
                    const { width, height } = event.nativeEvent.layout;
                    menuSize.set({ width, height });
                  }}
                >
                  <View className="overflow-hidden rounded-xl py-1.5">
                    {children}
                  </View>
                </Animated.View>
              </Animated.View>
            </View>
          </OverlayGestureRoot>
        </FullWindowOverlay>
      </MenuContext>
    </Portal>
  );
}

type DropdownMenuItemProps = {
  children: ReactNode;
  className?: string;
  disabled?: boolean;
  onPress: () => void;
  textValue: string;
};

export function DropdownMenuItem({
  children,
  className,
  disabled = false,
  onPress,
  textValue
}: DropdownMenuItemProps) {
  // Read without `useMenuContext`: Fast Refresh recreates the context while
  // the root portal host still holds the tree from before the edit, which
  // renders once without a menu before the new tree replaces it.
  const menu = use(MenuContext);

  return (
    <Pressable
      accessibilityRole="menuitem"
      accessibilityLabel={textValue}
      accessibilityState={{ disabled }}
      disabled={disabled}
      className={cn(
        'active:bg-muted h-12 flex-row items-center justify-between gap-3 px-4',
        disabled && 'opacity-50',
        className
      )}
      onPress={() => {
        if (menu) {
          scheduleOnUI(menu.motion.hide);
        }

        onPress();
      }}
    >
      {children}
    </Pressable>
  );
}

export function DropdownMenuSeparator({ className }: { className?: string }) {
  return <View className={cn('bg-border h-px', className)} />;
}
