import {
  countPending,
  formatClock,
  formatSet,
  groupLifts,
  type Lift,
  type LiftGroup
} from '@/src/features/design-lab/attempt-board.data';
import {
  attemptBoardFonts,
  type AttemptBoardTheme
} from '@/src/features/design-lab/attempt-board.theme';
import { FinishDialog } from '@/src/features/design-lab/components/board-overlays';
import { RestPill } from '@/src/features/design-lab/components/rest-pill';
import { useDesignLab } from '@/src/features/design-lab/design-lab-provider';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Fragment, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

const STRIP_LAMP_SIZE = 10;

function useNow(running: boolean) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!running) {
      return;
    }

    const interval = setInterval(() => setNow(Date.now()), 1000);

    return () => clearInterval(interval);
  }, [running]);

  return now;
}

function LiftSummary({
  lift,
  theme
}: {
  lift: Lift;
  theme: AttemptBoardTheme;
}) {
  return (
    <View style={styles.summary}>
      <View style={styles.summaryTop}>
        <Text
          style={[styles.liftName, { color: theme.lit }]}
          textBreakStrategy="simple"
        >
          {lift.name.toUpperCase()}
        </Text>
        <View style={styles.strip}>
          {lift.attempts.map(attempt => (
            <View
              key={attempt.id}
              style={[
                styles.stripLamp,
                attempt.confirmed
                  ? { backgroundColor: theme.lamp, borderColor: theme.lamp }
                  : { borderColor: theme.dimLarge }
              ]}
            />
          ))}
        </View>
      </View>
      <Text style={styles.sets}>
        {lift.attempts.map((attempt, index) => (
          <Fragment key={attempt.id}>
            {index > 0 ? (
              <Text style={{ color: theme.dimSmall }}>{'  ·  '}</Text>
            ) : null}
            <Text
              style={{ color: attempt.confirmed ? theme.lit : theme.dimSmall }}
            >
              {formatSet(attempt)}
            </Text>
          </Fragment>
        ))}
      </Text>
    </View>
  );
}

function describeGroup(group: LiftGroup) {
  const names = group.lifts.map(lift => lift.name).join(' and ');
  const confirmed = group.lifts.reduce(
    (total, lift) => total + lift.attempts.filter(a => a.confirmed).length,
    0
  );
  const total = group.lifts.reduce(
    (sum, lift) => sum + lift.attempts.length,
    0
  );
  const kind = group.lifts.length > 1 ? 'Superset, ' : '';

  return `${kind}${names}, ${confirmed} of ${total} sets confirmed`;
}

export function WorkoutPageScreen() {
  const router = useRouter();
  const {
    theme,
    setThemeName,
    lifts,
    startedAt,
    finished,
    finish,
    reset,
    rest,
    startRest,
    cancelRest
  } = useDesignLab();
  const [confirmingFinish, setConfirmingFinish] = useState(false);
  const now = useNow(!finished);
  const groups = groupLifts(lifts);

  return (
    <View
      className="pt-safe flex-1"
      style={{ backgroundColor: theme.background }}
    >
      <StatusBar style={theme.statusBar} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={[styles.header, { borderBottomColor: theme.rule }]}>
          <View style={styles.headerTop}>
            <Text
              style={[styles.title, { color: theme.lit }]}
              maxFontSizeMultiplier={1.25}
              numberOfLines={1}
            >
              PUSH A
            </Text>
            <Text
              maxFontSizeMultiplier={1.25}
              style={[
                styles.clock,
                { color: finished ? theme.meta : theme.lit }
              ]}
            >
              {finished ? 'Done' : formatClock((now - startedAt) / 1000)}
            </Text>
          </View>
          <Text style={[styles.dateLine, { color: theme.meta }]}>
            Tue 9 Dec · kg
          </Text>
        </View>

        {groups.map(group => (
          <Pressable
            key={group.id}
            onPress={() =>
              router.navigate({
                pathname: '/design-lab/[groupId]',
                params: { groupId: group.id }
              })
            }
            accessibilityRole="button"
            accessibilityLabel={describeGroup(group)}
            style={({ pressed }) => [
              styles.row,
              {
                borderBottomColor: theme.rule,
                backgroundColor: pressed ? theme.surface : 'transparent'
              }
            ]}
          >
            {group.lifts.length > 1 ? (
              <View
                pointerEvents="none"
                style={[styles.bracket, { backgroundColor: theme.meta }]}
              />
            ) : null}
            {group.lifts.map(lift => (
              <LiftSummary key={lift.id} lift={lift} theme={theme} />
            ))}
          </Pressable>
        ))}

        <View style={styles.themeSwitch}>
          {(['board', 'scoresheet'] as const).map(name => (
            <Pressable
              key={name}
              onPress={() => setThemeName(name)}
              accessibilityRole="button"
              accessibilityState={{ selected: theme.name === name }}
              style={[
                styles.themeOption,
                {
                  borderColor:
                    theme.name === name ? theme.lit : theme.controlBorder
                }
              ]}
            >
              <Text
                style={[
                  styles.themeLabel,
                  { color: theme.name === name ? theme.lit : theme.meta }
                ]}
              >
                {name === 'board' ? 'BOARD' : 'SCORESHEET'}
              </Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>

      <View
        className="pb-safe-offset-3"
        style={[
          styles.bar,
          { backgroundColor: theme.background, borderTopColor: theme.rule }
        ]}
      >
        {finished ? (
          <Pressable
            onPress={reset}
            accessibilityRole="button"
            style={[
              styles.finish,
              styles.wide,
              { backgroundColor: theme.primaryFill }
            ]}
          >
            <Text style={[styles.finishLabel, { color: theme.primaryText }]}>
              RESET SAMPLE
            </Text>
          </Pressable>
        ) : (
          <>
            {rest.deadline !== null ? (
              <RestPill
                theme={theme}
                durationSeconds={rest.durationSeconds}
                liftName={rest.liftName}
                rest={rest}
                onStart={() => startRest(rest.durationSeconds, rest.liftName)}
                onCancel={cancelRest}
              />
            ) : (
              <View style={styles.wide} />
            )}
            <Pressable
              onPress={() => setConfirmingFinish(true)}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.finish,
                {
                  backgroundColor: theme.primaryFill,
                  opacity: pressed ? 0.8 : 1
                }
              ]}
            >
              <Text style={[styles.finishLabel, { color: theme.primaryText }]}>
                FINISH
              </Text>
            </Pressable>
          </>
        )}
      </View>

      {confirmingFinish ? (
        <FinishDialog
          theme={theme}
          pendingCount={countPending(lifts)}
          onCancel={() => setConfirmingFinish(false)}
          onFinish={() => {
            finish();
            setConfirmingFinish(false);
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: 32 },
  header: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 16,
    borderBottomWidth: StyleSheet.hairlineWidth
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: 16
  },
  title: {
    flexShrink: 1,
    fontFamily: attemptBoardFonts.extraBold,
    fontSize: 32,
    lineHeight: 40
  },
  clock: {
    fontFamily: attemptBoardFonts.bold,
    fontSize: 26,
    lineHeight: 32
  },
  dateLine: {
    marginTop: 2,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 1,
    textTransform: 'uppercase'
  },
  row: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 14,
    borderBottomWidth: StyleSheet.hairlineWidth
  },
  bracket: {
    position: 'absolute',
    left: 8,
    top: 20,
    bottom: 20,
    width: 2,
    borderRadius: 1
  },
  summary: { gap: 4 },
  summaryTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12
  },
  liftName: {
    flex: 1,
    fontFamily: attemptBoardFonts.bold,
    fontSize: 21,
    lineHeight: 26
  },
  strip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    maxWidth: 112,
    gap: 6
  },
  stripLamp: {
    width: STRIP_LAMP_SIZE,
    height: STRIP_LAMP_SIZE,
    borderRadius: STRIP_LAMP_SIZE / 2,
    borderWidth: 1.5
  },
  sets: {
    fontSize: 14,
    lineHeight: 20,
    fontVariant: ['tabular-nums']
  },
  themeSwitch: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 28
  },
  themeOption: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: 1.5,
    justifyContent: 'center'
  },
  themeLabel: {
    fontFamily: attemptBoardFonts.semiBold,
    fontSize: 15,
    letterSpacing: 0.6,
    lineHeight: 18
  },
  bar: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth
  },
  finish: {
    height: 56,
    paddingHorizontal: 30,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center'
  },
  wide: { flex: 1 },
  finishLabel: {
    fontFamily: attemptBoardFonts.bold,
    fontSize: 19,
    lineHeight: 22,
    letterSpacing: 0.8
  }
});
