import { useExerciseTrackActions } from '@/src/features/workouts/set-entry/hooks/use-exercise-track-actions';
import type { SetCommitResult } from '@/src/features/workouts/set-entry/components/set-form/set-form.types';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  Platform,
  ScrollView,
  type KeyboardEvent,
  type LayoutRectangle
} from 'react-native';
import {
  ExerciseTrackProvider,
  useExerciseTrackContext
} from '@/src/features/workouts/set-entry/components/last-workout-summary';
import { SetForm } from '@/src/features/workouts/set-entry/components/set-form/set-form';
import { scheduleIdleTask } from '@/src/lib/utils/schedule-idle-task.utils';
import { useReducedMotion } from '@/src/lib/animations/use-reduced-motion.hook';
import type { WorkoutExerciseWithSets } from '@/src/features/workouts/shared/workout-components.types';

interface ExerciseTrackTabProps {
  item: WorkoutExerciseWithSets;
  historyBeforeStartedAt?: number;
  historyTemplateId?: string | null;
  mode?: 'active' | 'historical';
  preserveExistingSetCompletedAt?: boolean;
  onVerticalScrollStart?: () => void;
  onVerticalScrollEnd?: () => void;
}

export function ExerciseTrackSection(props: ExerciseTrackTabProps) {
  return (
    <ExerciseTrackProvider
      item={props.item}
      historyBeforeStartedAt={props.historyBeforeStartedAt}
      historyTemplateId={props.historyTemplateId}
    >
      <ExerciseTrackContent {...props} />
    </ExerciseTrackProvider>
  );
}

function ExerciseTrackContent({
  item,
  historyBeforeStartedAt,
  mode = 'active',
  preserveExistingSetCompletedAt = false,
  onVerticalScrollStart,
  onVerticalScrollEnd
}: ExerciseTrackTabProps) {
  const reduceMotion = useReducedMotion();
  const { trackingType, latestHistorySets, refreshHistory } =
    useExerciseTrackContext();

  const scrollViewRef = useRef<ScrollView>(null);
  const focusedRowKeyRef = useRef<string | null>(null);
  const rowKeyToScrollToRef = useRef<string | null>(null);
  const pendingAnimationFramesRef = useRef(new Set<number>());
  const pendingIdleTasksRef = useRef(new Set<() => void>());
  const rowLayoutsRef = useRef(new Map<string, LayoutRectangle>());
  const [keyboardInset, setKeyboardInset] = useState(0);

  const scrollToBottom = useCallback(() => {
    const animationFrame = requestAnimationFrame(() => {
      pendingAnimationFramesRef.current.delete(animationFrame);
      scrollViewRef.current?.scrollToEnd({ animated: !reduceMotion });
    });

    pendingAnimationFramesRef.current.add(animationFrame);
  }, [reduceMotion]);

  const schedulePostMutationWork = useCallback(() => {
    let cancelIdleTask: () => void = () => undefined;

    cancelIdleTask = scheduleIdleTask(() => {
      pendingIdleTasksRef.current.delete(cancelIdleTask);
      void refreshHistory();
    });

    pendingIdleTasksRef.current.add(cancelIdleTask);
  }, [refreshHistory]);

  const scrollToFocusedRow = useCallback(() => {
    const focusedRowKey = focusedRowKeyRef.current;

    if (!focusedRowKey) {
      return;
    }

    const rowLayout = rowLayoutsRef.current.get(focusedRowKey);

    if (!rowLayout) {
      return;
    }

    scrollViewRef.current?.scrollTo({
      animated: !reduceMotion,
      y: Math.max(0, rowLayout.y - 12)
    });
  }, [reduceMotion]);

  const scheduleScrollToFocusedRow = useCallback(() => {
    setTimeout(scrollToFocusedRow, 100);
  }, [scrollToFocusedRow]);

  useEffect(() => {
    const pendingAnimationFrames = pendingAnimationFramesRef.current;
    const pendingIdleTasks = pendingIdleTasksRef.current;

    return () => {
      for (const cancelIdleTask of pendingIdleTasks) {
        cancelIdleTask();
      }

      pendingIdleTasks.clear();

      for (const animationFrame of pendingAnimationFrames) {
        cancelAnimationFrame(animationFrame);
      }

      pendingAnimationFrames.clear();
    };
  }, []);

  useEffect(() => {
    const handleKeyboardShow = (event: KeyboardEvent) => {
      setKeyboardInset(event.endCoordinates.height);
      scheduleScrollToFocusedRow();
    };

    const handleKeyboardHide = () => {
      setKeyboardInset(0);
    };

    const show = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      handleKeyboardShow
    );
    const hide = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      handleKeyboardHide
    );

    return () => {
      show.remove();
      hide.remove();
    };
  }, [scheduleScrollToFocusedRow]);

  const handleRowFocus = useCallback(
    (rowKey: string) => {
      focusedRowKeyRef.current = rowKey;
      scheduleScrollToFocusedRow();
    },
    [scheduleScrollToFocusedRow]
  );

  const handleRowLayout = useCallback(
    (rowKey: string, layout: LayoutRectangle) => {
      rowLayoutsRef.current.set(rowKey, layout);

      if (rowKeyToScrollToRef.current === rowKey) {
        rowKeyToScrollToRef.current = null;
        scrollToBottom();
      }
    },
    [scrollToBottom]
  );

  const handleRowAdded = useCallback((rowKey: string) => {
    rowKeyToScrollToRef.current = rowKey;
  }, []);

  const {
    addSet: _handleAddSet,
    updateSet: _handleUpdateSet,
    deleteSet: _handleDeleteSet
  } = useExerciseTrackActions({
    item,
    editingSetId: null,
    setEditingSetId: () => undefined,
    completedAt: historyBeforeStartedAt,
    enableFeedback: mode === 'active',
    preserveExistingSetCompletedAt,
    rebuildProgressOnChange: mode === 'active'
  });

  const handleAddSet = async (
    data: Parameters<typeof _handleAddSet>[0]
  ): Promise<SetCommitResult> => {
    const result = await Promise.resolve(_handleAddSet(data));

    schedulePostMutationWork();

    return result;
  };

  const handleUpdateSet = async (
    data: Parameters<typeof _handleUpdateSet>[0]
  ): Promise<SetCommitResult | undefined> => {
    const result = await Promise.resolve(_handleUpdateSet(data));

    schedulePostMutationWork();

    return result;
  };

  const handleDeleteSet = async (
    setId: Parameters<typeof _handleDeleteSet>[0]
  ) => {
    await Promise.resolve(_handleDeleteSet(setId));
    schedulePostMutationWork();
  };

  return (
    <ScrollView
      ref={scrollViewRef}
      className="flex-1"
      nestedScrollEnabled={true}
      directionalLockEnabled={true}
      scrollIndicatorInsets={{ right: 1 }}
      contentContainerStyle={{ paddingBottom: keyboardInset + 32 }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      onScrollBeginDrag={onVerticalScrollStart}
      onScrollEndDrag={onVerticalScrollEnd}
      onMomentumScrollEnd={onVerticalScrollEnd}
    >
      <SetForm
        trackingType={trackingType}
        sets={item.sets}
        previousSets={latestHistorySets}
        enableStopwatch={mode === 'active'}
        onRowFocus={handleRowFocus}
        onRowLayout={handleRowLayout}
        onRowAdded={handleRowAdded}
        onAddSet={handleAddSet}
        onUpdateSet={handleUpdateSet}
        onDeleteSet={handleDeleteSet}
      />
    </ScrollView>
  );
}
