import {
  BottomSheet,
  BottomSheetHeader
} from '@/src/components/ui/bottom-sheet';
import { Button } from '@/src/components/ui/button';
import { Icon } from '@/src/components/ui/icon';
import { Text } from '@/src/components/ui/text';
import { useSettings } from '@/src/features/settings/hooks/use-settings';
import { RestTimerActiveContent } from '@/src/features/rest-timer/components/rest-timer-active-content';
import { RestTimerIdleContent } from '@/src/features/rest-timer/components/rest-timer-idle-content';
import {
  type RestTimerContext,
  useRestTimerStore
} from '@/src/features/rest-timer/rest-timer.store';
import { useReducedMotion } from '@/src/lib/animations/use-reduced-motion.hook';
import { cn } from '@/src/lib/utils/cn.utils';
import { XIcon } from 'lucide-react-native';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

// Keeps the countdown on screen at 0:00 while the completion beats at 0, 200
// and 400 ms play out, then hands over to the idle content.
const REST_TIMER_COMPLETION_HOLD_MS = 1000;

interface RestTimerCompletionHold {
  sequence: number;
  activeDuration: number;
}

/**
 * Derived during render, so the frame that lands the `complete` transition
 * still shows the countdown instead of flashing the idle content first.
 */
function useRestTimerCompletionHold() {
  const reduceMotion = useReducedMotion();
  const status = useRestTimerStore(state => state.status);
  const transition = useRestTimerStore(state => state.transition);
  const activeDuration = useRestTimerStore(
    state => state.activeDurationSeconds
  );
  const [observed, setObserved] = useState({ status, activeDuration });
  const [hold, setHold] = useState<RestTimerCompletionHold | null>(null);

  if (
    observed.status !== status ||
    observed.activeDuration !== activeDuration
  ) {
    setObserved({ status, activeDuration });

    if (
      !reduceMotion &&
      status === 'idle' &&
      observed.status !== 'idle' &&
      transition?.kind === 'complete'
    ) {
      setHold({
        sequence: transition.sequence,
        activeDuration: observed.activeDuration
      });
    }
  }

  const activeHold =
    !reduceMotion &&
    status === 'idle' &&
    hold !== null &&
    transition?.sequence === hold.sequence
      ? hold
      : null;

  useEffect(() => {
    if (!activeHold) {
      return;
    }

    const timeout = setTimeout(() => {
      setHold(null);
    }, REST_TIMER_COMPLETION_HOLD_MS);

    return () => clearTimeout(timeout);
  }, [activeHold]);

  return activeHold;
}

interface RestTimerSheetProps {
  isOpen: boolean;
  context?: RestTimerContext;
  onClose: () => void;
}

export function RestTimerSheet({
  isOpen,
  context,
  onClose
}: RestTimerSheetProps) {
  const setSheetOpen = useRestTimerStore(state => state.setSheetOpen);
  const registeredOpenRef = useRef(false);

  useEffect(() => {
    if (isOpen && !registeredOpenRef.current) {
      registeredOpenRef.current = true;
      setSheetOpen(true);
    }

    if (!isOpen && registeredOpenRef.current) {
      registeredOpenRef.current = false;
      setSheetOpen(false);
    }
  }, [isOpen, setSheetOpen]);

  useEffect(
    () => () => {
      if (registeredOpenRef.current) {
        registeredOpenRef.current = false;
        setSheetOpen(false);
      }
    },
    [setSheetOpen]
  );

  const handleClose = useCallback(() => {
    onClose();
  }, [onClose]);

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={handleClose}
      enableDynamicSizing
      keyboardBehavior="interactive"
      enableContentPanningGesture={false}
    >
      <RestTimerSheetContent
        isOpen={isOpen}
        context={context}
        onClose={handleClose}
      />
    </BottomSheet>
  );
}

type RestTimerSheetContentProps = RestTimerSheetProps;

const RestTimerSheetContent = memo(function RestTimerSheetContent({
  isOpen,
  context,
  onClose
}: RestTimerSheetContentProps) {
  const { restTimerDuration: defaultDuration } = useSettings();
  const storeStatus = useRestTimerStore(state => state.status);
  const completionHold = useRestTimerCompletionHold();
  // The held completion still reads as a rest in progress until it hands over.
  const status = completionHold ? 'running' : storeStatus;
  const activeContext = useRestTimerStore(state => state.context);
  const syncDefaultDuration = useRestTimerStore(
    state => state.syncDefaultDuration
  );
  const syncOnOpen = useRestTimerStore(state => state.syncOnOpen);
  const wasOpenRef = useRef(false);
  const [openToken, setOpenToken] = useState(0);
  const subtitle =
    status === 'idle'
      ? 'Set the next rest interval'
      : (activeContext.exerciseName ??
        (status === 'paused' ? 'Rest paused' : 'Rest in progress'));

  useEffect(() => {
    syncDefaultDuration(defaultDuration);
  }, [defaultDuration, syncDefaultDuration]);

  useEffect(() => {
    const didOpen = isOpen && !wasOpenRef.current;

    wasOpenRef.current = isOpen;

    if (!didOpen) {
      return;
    }

    setOpenToken(currentToken => currentToken + 1);
    syncOnOpen(defaultDuration);
  }, [defaultDuration, isOpen, syncOnOpen]);

  return (
    <>
      <BottomSheetHeader className="flex-row items-center justify-between pt-2 pb-3">
        <View className="min-w-0 flex-1 gap-1 pr-3">
          <Text variant="h2">Rest timer</Text>
          <Text
            variant="small"
            weight="medium"
            numberOfLines={1}
            className="text-secondary-foreground"
          >
            {subtitle}
          </Text>
        </View>
        <Button
          variant="secondary"
          size="icon"
          accessibilityLabel="Close rest timer"
          onPress={onClose}
        >
          <Icon as={XIcon} size="lg" tone="foreground" />
        </Button>
      </BottomSheetHeader>

      <View
        className={cn(
          'pb-safe-offset-2 px-4 pt-2',
          status === 'idle' && 'gap-4'
        )}
      >
        <View
          pointerEvents={status === 'idle' ? 'auto' : 'none'}
          accessibilityElementsHidden={status !== 'idle'}
          importantForAccessibility={
            status === 'idle' ? 'auto' : 'no-hide-descendants'
          }
          className={cn(
            'gap-4',
            status !== 'idle' && 'absolute inset-x-4 top-2 opacity-0'
          )}
        >
          <RestTimerIdleContent
            defaultDuration={defaultDuration}
            context={context}
            openToken={openToken}
          />
        </View>
        {status !== 'idle' ? (
          <RestTimerActiveContent
            completedActiveDuration={completionHold?.activeDuration}
          />
        ) : null}
      </View>
    </>
  );
});
