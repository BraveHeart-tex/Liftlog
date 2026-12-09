import {
  addAttempt,
  groupLifts,
  removeAttempt,
  setAttemptReps,
  setAttemptWeight,
  toggleAttempt,
  type Lift
} from '@/src/features/design-lab/attempt-board.data';
import {
  attemptBoardFonts,
  type AttemptBoardTheme
} from '@/src/features/design-lab/attempt-board.theme';
import { AttemptEditor } from '@/src/features/design-lab/components/board-overlays';
import { RestPill } from '@/src/features/design-lab/components/rest-pill';
import { SetRow } from '@/src/features/design-lab/components/set-row';
import { useDesignLab } from '@/src/features/design-lab/design-lab-provider';
import { ImpactFeedbackStyle, impactAsync } from 'expo-haptics';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ArrowLeftIcon, PlusIcon } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

const WEIGHT_STEP_KG = 2.5;

interface EditTarget {
  liftId: string;
  attemptId: string;
}

interface LiftSectionProps {
  lift: Lift;
  isOnly: boolean;
  theme: AttemptBoardTheme;
  finished: boolean;
  onToggle: (attemptId: string) => void;
  onEdit: (attemptId: string) => void;
  onAdd: () => void;
}

function LiftSection({
  lift,
  isOnly,
  theme,
  finished,
  onToggle,
  onEdit,
  onAdd
}: LiftSectionProps) {
  return (
    <View style={styles.section}>
      <Text
        style={[
          isOnly ? styles.title : styles.sectionTitle,
          { color: theme.lit }
        ]}
        textBreakStrategy="simple"
      >
        {lift.name.toUpperCase()}
      </Text>
      <View style={[styles.columns, { borderBottomColor: theme.rule }]}>
        <Text style={[styles.columnLabel, { color: theme.meta }]}>Today</Text>
        <Text style={[styles.columnLabel, { color: theme.meta }]}>Last</Text>
      </View>
      {lift.attempts.map((attempt, index) => (
        <SetRow
          key={attempt.id}
          attempt={attempt}
          number={index + 1}
          last={lift.last[index]}
          liftName={lift.name}
          theme={theme}
          onToggle={() => onToggle(attempt.id)}
          onEdit={() => onEdit(attempt.id)}
        />
      ))}
      {finished ? null : (
        <Pressable
          onPress={() => {
            void impactAsync(ImpactFeedbackStyle.Light);
            onAdd();
          }}
          accessibilityRole="button"
          accessibilityLabel={`Add a set to ${lift.name}`}
          style={({ pressed }) => [
            styles.addSet,
            { borderColor: theme.rule, opacity: pressed ? 0.6 : 1 }
          ]}
        >
          <PlusIcon size={16} color={theme.meta} strokeWidth={2.5} />
          <Text style={[styles.addSetLabel, { color: theme.meta }]}>
            ADD SET
          </Text>
        </Pressable>
      )}
    </View>
  );
}

export function ExerciseDetailScreen({ groupId }: { groupId: string }) {
  const router = useRouter();
  const { theme, lifts, setLifts, finished, rest, startRest, cancelRest } =
    useDesignLab();
  const [editing, setEditing] = useState<EditTarget | null>(null);
  const group = groupLifts(lifts).find(item => item.id === groupId);
  const isSuperset = (group?.lifts.length ?? 0) > 1;
  const restSeconds = group?.lifts[0]?.restSeconds ?? 120;
  const restName = isSuperset
    ? 'Superset'
    : (group?.lifts[0]?.name ?? 'Exercise');

  const editLift = lifts.find(lift => lift.id === editing?.liftId);
  const editIndex =
    editLift?.attempts.findIndex(item => item.id === editing?.attemptId) ?? -1;
  const editAttempt = editLift?.attempts[editIndex];

  return (
    <View
      className="pt-safe flex-1"
      style={{ backgroundColor: theme.background }}
    >
      <StatusBar style={theme.statusBar} />
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Back to workout"
          style={({ pressed }) => [
            styles.back,
            { backgroundColor: pressed ? theme.surface : 'transparent' }
          ]}
        >
          <ArrowLeftIcon size={24} color={theme.lit} strokeWidth={2} />
        </Pressable>
        {isSuperset ? (
          <Text style={[styles.eyebrow, { color: theme.meta }]}>SUPERSET</Text>
        ) : null}
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {group?.lifts.map(lift => (
          <LiftSection
            key={lift.id}
            lift={lift}
            isOnly={!isSuperset}
            theme={theme}
            finished={finished}
            onToggle={attemptId =>
              setLifts(current => toggleAttempt(current, lift.id, attemptId))
            }
            onEdit={attemptId => setEditing({ liftId: lift.id, attemptId })}
            onAdd={() => setLifts(current => addAttempt(current, lift.id))}
          />
        ))}
      </ScrollView>

      {finished ? null : (
        <View
          className="pb-safe-offset-3"
          style={[
            styles.bar,
            { backgroundColor: theme.background, borderTopColor: theme.rule }
          ]}
        >
          <RestPill
            theme={theme}
            durationSeconds={restSeconds}
            liftName={restName}
            rest={rest}
            onStart={() => startRest(restSeconds, restName)}
            onCancel={cancelRest}
          />
        </View>
      )}

      {editLift && editAttempt ? (
        <AttemptEditor
          theme={theme}
          liftName={editLift.name}
          attemptNumber={editIndex + 1}
          attempt={editAttempt}
          weightStep={WEIGHT_STEP_KG}
          onWeight={weight =>
            setLifts(current =>
              setAttemptWeight(current, editLift.id, editAttempt.id, weight)
            )
          }
          onReps={reps =>
            setLifts(current =>
              setAttemptReps(current, editLift.id, editAttempt.id, reps)
            )
          }
          onRemove={() => {
            setLifts(current =>
              removeAttempt(current, editLift.id, editAttempt.id)
            );
            setEditing(null);
          }}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 8,
    paddingTop: 4
  },
  back: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center'
  },
  eyebrow: {
    fontFamily: attemptBoardFonts.semiBold,
    fontSize: 15,
    lineHeight: 18,
    letterSpacing: 1.2
  },
  scroll: {
    paddingHorizontal: 20,
    paddingBottom: 32,
    gap: 36
  },
  section: {},
  title: {
    fontFamily: attemptBoardFonts.extraBold,
    fontSize: 34,
    lineHeight: 42
  },
  sectionTitle: {
    fontFamily: attemptBoardFonts.bold,
    fontSize: 26,
    lineHeight: 32
  },
  columns: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingLeft: 24,
    paddingRight: 48,
    paddingTop: 12,
    paddingBottom: 6,
    borderBottomWidth: StyleSheet.hairlineWidth
  },
  columnLabel: {
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 1.2,
    textTransform: 'uppercase'
  },
  addSet: {
    marginTop: 8,
    height: 52,
    borderRadius: 26,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6
  },
  addSetLabel: {
    fontFamily: attemptBoardFonts.semiBold,
    fontSize: 16,
    lineHeight: 20,
    letterSpacing: 0.8
  },
  bar: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth
  }
});
