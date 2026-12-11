import { StyledFlashList } from '@/src/components/styled/flash-list';
import { Icon } from '@/src/components/ui/icon';
import { PressableSurface } from '@/src/components/ui/pressable-surface';
import { Text } from '@/src/components/ui/text';
import type { Workout } from '@/src/db/schema';
import { TimelinePageBlock } from '@/src/features/workouts/today/components/timeline-page-block';
import { TimelineSectionHeader } from '@/src/features/workouts/today/components/timeline-section-header';
import {
  useTimelinePages,
  type TimelineListItem
} from '@/src/features/workouts/today/hooks/use-timeline-pages';
import { formatTimelineMonth } from '@/src/features/workouts/today/timeline.utils';
import { useReducedMotion } from '@/src/lib/animations/use-reduced-motion.hook';
import { iconSizes } from '@/src/theme/sizes';
import type { FlashListRef } from '@shopify/flash-list';
import { ArrowUpIcon } from 'lucide-react-native';
import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent
} from 'react-native';

// Today's page is the list's first row, so earlier rows lay out below it.
const TODAY_ROW = { type: 'today', key: 'today' } as const;

type TimelineRow = typeof TODAY_ROW | TimelineListItem;

interface TodayTimelineProps {
  todayDateKey: Workout['dateKey'];
  todayContent: ReactNode;
  onOpenWorkout: (workoutId: string) => void;
}

/**
 * The timeline's one virtualized list: today's page first, then earlier pages
 * under sticky date sections, newest day first.
 */
export function TodayTimeline({
  todayDateKey,
  todayContent,
  onOpenWorkout
}: TodayTimelineProps) {
  const reduceMotion = useReducedMotion();
  const listRef = useRef<FlashListRef<TimelineRow>>(null);
  const [pinnedSectionIndex, setPinnedSectionIndex] = useState<number>();
  const { items, sectionIndices, loadMorePages } =
    useTimelinePages(todayDateKey);
  const rows = useMemo<TimelineRow[]>(() => [TODAY_ROW, ...items], [items]);
  const sectionRowIndices = useMemo(
    () => sectionIndices.map(index => index + 1),
    [sectionIndices]
  );

  // The day pinned under the header is found from the raw scroll offset and
  // the row layouts. FlashList 2.0.2 sticky headers and viewability apply a
  // first-item offset it can mismeasure on mount (-42 dp on today's page with
  // a workout in progress), which pinned the next day early.
  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const list = listRef.current;
      const offset = event.nativeEvent.contentOffset.y;
      const firstEarlierRow = list?.getLayout(1);

      if (!list || !firstEarlierRow || offset < firstEarlierRow.y) {
        setPinnedSectionIndex(undefined);

        return;
      }

      let low = 0;
      let high = sectionRowIndices.length - 1;
      let pinnedIndex: number | undefined;

      while (low <= high) {
        const middle = Math.floor((low + high) / 2);
        const sectionIndex = sectionRowIndices[middle];
        const sectionY = list.getLayout(sectionIndex)?.y ?? Infinity;

        if (sectionY <= offset) {
          pinnedIndex = sectionIndex;
          low = middle + 1;
        } else {
          high = middle - 1;
        }
      }

      setPinnedSectionIndex(pinnedIndex);
    },
    [sectionRowIndices]
  );

  const pinnedRow =
    pinnedSectionIndex === undefined ? undefined : rows[pinnedSectionIndex];
  const pinnedSection = pinnedRow?.type === 'section' ? pinnedRow : undefined;

  const scrollToToday = useCallback(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: !reduceMotion });
  }, [reduceMotion]);

  const renderItem = useCallback(
    ({ item }: { item: TimelineRow }) =>
      item.type === 'today' ? (
        <>{todayContent}</>
      ) : item.type === 'section' ? (
        <TimelineSectionHeader
          dateKey={item.dateKey}
          todayDateKey={todayDateKey}
          workoutCount={item.workoutCount}
        />
      ) : (
        <View className="px-4 pb-2">
          <TimelinePageBlock page={item.page} onPress={onOpenWorkout} />
        </View>
      ),
    [onOpenWorkout, todayContent, todayDateKey]
  );

  return (
    <View className="min-h-0 flex-1">
      <View className="h-12 flex-row items-center justify-between gap-3 px-4">
        {pinnedSection ? (
          <>
            <Text variant="h3" numberOfLines={1} className="flex-1">
              {formatTimelineMonth(pinnedSection.dateKey, todayDateKey)}
            </Text>
            <PressableSurface
              className="bg-card border-border min-h-12 flex-row items-center gap-1 rounded-full border px-3"
              accessibilityRole="button"
              accessibilityLabel="Scroll to today"
              onPress={scrollToToday}
            >
              <Icon as={ArrowUpIcon} tone="primary" size={iconSizes.sm} />
              <Text variant="small" tone="primary">
                Today
              </Text>
            </PressableSurface>
          </>
        ) : null}
      </View>

      <View className="min-h-0 flex-1">
        <StyledFlashList
          ref={listRef}
          data={rows}
          extraData={todayContent}
          renderItem={renderItem}
          keyExtractor={item => item.key}
          getItemType={item => item.type}
          className="flex-1"
          contentContainerClassName="pb-6"
          keyboardShouldPersistTaps="handled"
          onScroll={handleScroll}
          scrollEventThrottle={16}
          onEndReached={loadMorePages}
          onEndReachedThreshold={0.5}
        />
        {pinnedSection ? (
          <View className="absolute top-0 right-0 left-0" pointerEvents="none">
            <TimelineSectionHeader
              dateKey={pinnedSection.dateKey}
              todayDateKey={todayDateKey}
              workoutCount={pinnedSection.workoutCount}
            />
          </View>
        ) : null}
      </View>
    </View>
  );
}
