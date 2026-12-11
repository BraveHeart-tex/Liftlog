import {
  BottomSheet,
  BottomSheetHeader,
  BottomSheetSafeContent,
  BottomSheetTitle
} from '@/src/components/ui/bottom-sheet';
import type { Workout } from '@/src/db/schema';
import { DEFAULT_CALENDAR_HEIGHT } from '@/src/features/workouts/history/calendar/workout-log-calendar.constants';
import { getJumpToDateTarget } from '@/src/features/workouts/history/calendar/workout-log-calendar.helpers';
import { WorkoutLogCalendar } from '@/src/features/workouts/history/components/workout-log-calendar';
import { useWorkoutCalendarMarks } from '@/src/features/workouts/history/hooks/use-workout-log';
import { formatTimelineSectionDate } from '@/src/features/workouts/today/timeline.utils';
import { useCallback } from 'react';
import { Alert } from 'react-native';

const JUMP_TO_DATE_PAST_MONTH_RANGE = 12;
// The calendar's fixed height plus the handle, title and bottom safe area.
const JUMP_TO_DATE_SNAP_POINTS = [DEFAULT_CALENDAR_HEIGHT + 120];

interface JumpToDateSheetProps {
  isOpen: boolean;
  todayDateKey: Workout['dateKey'];
  onClose: () => void;
  onJumpToToday: () => void;
  onJumpToDate: (dateKey: Workout['dateKey']) => void;
  onLogWorkout: (dateKey: Workout['dateKey']) => void;
}

/**
 * A month grid marking the days with workouts. A marked day or today jumps the
 * timeline there; any other earlier day asks before logging a workout on it.
 */
export function JumpToDateSheet({
  isOpen,
  todayDateKey,
  onClose,
  onJumpToToday,
  onJumpToDate,
  onLogWorkout
}: JumpToDateSheetProps) {
  const { workoutCountByDateKey, isLive, error } = useWorkoutCalendarMarks(
    JUMP_TO_DATE_PAST_MONTH_RANGE
  );

  const handleSelectDate = useCallback(
    (dateKey: Workout['dateKey']) => {
      // Until the marks arrive a marked day would read as empty.
      if (!isLive && !error) {
        return;
      }

      const target = getJumpToDateTarget({
        dateKey,
        todayKey: todayDateKey,
        workoutCountByDateKey
      });

      if (target === 'today') {
        onJumpToToday();
      } else if (target === 'date-section') {
        onJumpToDate(dateKey);
      } else {
        Alert.alert(
          `Log a workout on ${formatTimelineSectionDate(dateKey, todayDateKey)}?`,
          undefined,
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Log workout', onPress: () => onLogWorkout(dateKey) }
          ]
        );
      }
    },
    [
      error,
      isLive,
      onJumpToDate,
      onJumpToToday,
      onLogWorkout,
      todayDateKey,
      workoutCountByDateKey
    ]
  );

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      snapPoints={JUMP_TO_DATE_SNAP_POINTS}
    >
      <BottomSheetHeader>
        <BottomSheetTitle>Jump to date</BottomSheetTitle>
      </BottomSheetHeader>

      <BottomSheetSafeContent>
        <WorkoutLogCalendar
          pastMonthRange={JUMP_TO_DATE_PAST_MONTH_RANGE}
          selectedDateKey=""
          workoutCountByDateKey={workoutCountByDateKey}
          onSelectDate={handleSelectDate}
        />
      </BottomSheetSafeContent>
    </BottomSheet>
  );
}
