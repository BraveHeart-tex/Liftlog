import { useDrizzle } from '@/src/providers/database-provider';
import type {
  NewExercise,
  WorkoutTemplate,
  WorkoutTemplateExercise
} from '@/src/db/schema';
import type { ExerciseListItem } from '@/src/features/exercises/exercise.repository';
import { normalizeExerciseName } from '@/src/features/exercises/exercise-name.utils';
import type { TemplateExerciseEditorRow } from '@/src/features/workouts/templates/components/template-exercise-editor';
import {
  saveWorkoutTemplateExerciseDraft,
  WorkoutTemplateExerciseDraftConflictError,
  type StagedTemplateCustomExercise,
  type WorkoutTemplateExerciseDraftBaselineRow
} from '@/src/features/workouts/templates/workout-template.repository';
import { normalizeSupersetRows } from '@/src/features/workouts/shared/superset.utils';
import { generateUuid } from '@/src/lib/utils/uuid.utils';
import { useCallback, useMemo, useRef, useState } from 'react';

interface DraftExerciseRow {
  templateExercise: WorkoutTemplateExercise;
  exercise: ExerciseListItem;
  stagedCustomExercise?: StagedTemplateCustomExercise;
}

interface UseWorkoutTemplateExerciseDraftParams {
  template: WorkoutTemplate;
  templateExerciseRows: WorkoutTemplateExercise[];
  exerciseById: Map<ExerciseListItem['id'], ExerciseListItem>;
}

function reconcileDraftRows(
  currentRows: DraftExerciseRow[],
  rows: Pick<WorkoutTemplateExercise, 'id' | 'supersetId'>[]
): DraftExerciseRow[] {
  const currentRowById = new Map(
    currentRows.map(row => [row.templateExercise.id, row] as const)
  );

  return rows.flatMap((row, order) => {
    const currentRow = currentRowById.get(row.id);

    return currentRow
      ? [
          {
            ...currentRow,
            templateExercise: {
              ...currentRow.templateExercise,
              order,
              supersetId: row.supersetId
            }
          }
        ]
      : [];
  });
}

function matchesBaseline(
  rows: DraftExerciseRow[],
  baselineRows: WorkoutTemplateExerciseDraftBaselineRow[]
) {
  if (rows.length !== baselineRows.length) {
    return false;
  }

  return rows.every(({ templateExercise }, order) => {
    const baselineRow = baselineRows.find(
      baseline => baseline.id === templateExercise.id
    );

    return (
      baselineRow?.order === order &&
      baselineRow.exerciseId === templateExercise.exerciseId &&
      baselineRow.supersetId === templateExercise.supersetId
    );
  });
}

function areDraftRowsEqual(
  firstRows: DraftExerciseRow[],
  secondRows: DraftExerciseRow[]
) {
  if (firstRows.length !== secondRows.length) {
    return false;
  }

  return firstRows.every((firstRow, index) => {
    const secondRow = secondRows[index];

    return (
      secondRow?.templateExercise.id === firstRow.templateExercise.id &&
      secondRow.templateExercise.exerciseId ===
        firstRow.templateExercise.exerciseId &&
      secondRow.templateExercise.supersetId ===
        firstRow.templateExercise.supersetId
    );
  });
}

type SaveWorkoutTemplateExerciseDraftResult =
  | { status: 'saved' }
  | { status: 'unchanged' }
  | {
      status: 'conflict';
      error: WorkoutTemplateExerciseDraftConflictError;
    }
  | { status: 'error'; error: unknown };

export function useWorkoutTemplateExerciseDraft({
  template,
  templateExerciseRows,
  exerciseById
}: UseWorkoutTemplateExerciseDraftParams) {
  const db = useDrizzle();
  const isSavingRef = useRef(false);
  const draftExerciseRowsRef = useRef<DraftExerciseRow[]>(undefined);
  const baselineExerciseRowsRef =
    useRef<WorkoutTemplateExerciseDraftBaselineRow[]>(undefined);
  const [draftExerciseRows, setDraftExerciseRows] =
    useState<DraftExerciseRow[]>();
  const [baselineExerciseRows, setBaselineExerciseRows] =
    useState<WorkoutTemplateExerciseDraftBaselineRow[]>();
  const [changeCount, setChangeCount] = useState(0);
  const [isSaving, setIsSaving] = useState(false);

  const start = useCallback(() => {
    const initialDraftRows = templateExerciseRows.flatMap(templateExercise => {
      const exercise = exerciseById.get(templateExercise.exerciseId);

      return exercise ? [{ templateExercise, exercise }] : [];
    });
    const initialBaselineRows = templateExerciseRows.map(templateExercise => ({
      id: templateExercise.id,
      exerciseId: templateExercise.exerciseId,
      order: templateExercise.order,
      supersetId: templateExercise.supersetId
    }));

    draftExerciseRowsRef.current = initialDraftRows;
    baselineExerciseRowsRef.current = initialBaselineRows;
    setDraftExerciseRows(initialDraftRows);
    setBaselineExerciseRows(initialBaselineRows);
    setChangeCount(0);
    isSavingRef.current = false;
    setIsSaving(false);
  }, [exerciseById, templateExerciseRows]);

  const discard = useCallback(() => {
    draftExerciseRowsRef.current = undefined;
    baselineExerciseRowsRef.current = undefined;
    setDraftExerciseRows(undefined);
    setBaselineExerciseRows(undefined);
    setChangeCount(0);
    isSavingRef.current = false;
    setIsSaving(false);
  }, []);

  const hasChanges = useMemo(() => {
    if (!draftExerciseRows || !baselineExerciseRows) {
      return false;
    }

    return !matchesBaseline(draftExerciseRows, baselineExerciseRows);
  }, [baselineExerciseRows, draftExerciseRows]);

  const updateDraftRows = useCallback(
    (update: (currentRows: DraftExerciseRow[]) => DraftExerciseRow[]) => {
      const currentRows = draftExerciseRowsRef.current;

      if (!currentRows) {
        return;
      }

      const nextRows = update(currentRows);

      if (areDraftRowsEqual(currentRows, nextRows)) {
        return;
      }

      draftExerciseRowsRef.current = nextRows;
      setDraftExerciseRows(nextRows);

      const currentBaselineRows = baselineExerciseRowsRef.current;

      setChangeCount(currentCount =>
        currentBaselineRows && matchesBaseline(nextRows, currentBaselineRows)
          ? 0
          : currentCount + 1
      );
    },
    []
  );

  const draftTemplateExercises = useMemo<TemplateExerciseEditorRow[]>(
    () =>
      draftExerciseRows?.map(({ templateExercise, exercise }) => ({
        id: templateExercise.id,
        exercise,
        supersetId: templateExercise.supersetId
      })) ?? [],
    [draftExerciseRows]
  );

  const draftExerciseById = useMemo(() => {
    if (!draftExerciseRows) {
      return exerciseById;
    }

    const nextExerciseById = new Map(exerciseById);

    for (const row of draftExerciseRows) {
      nextExerciseById.set(row.exercise.id, row.exercise);
    }

    return nextExerciseById;
  }, [draftExerciseRows, exerciseById]);

  const selectedExerciseIds = useMemo(
    () => draftExerciseRows?.map(row => row.templateExercise.exerciseId) ?? [],
    [draftExerciseRows]
  );

  const stagedCustomExerciseNames = useMemo(
    () =>
      draftExerciseRows
        ?.flatMap(row =>
          row.stagedCustomExercise ? [row.stagedCustomExercise.name] : []
        )
        .filter((name, index, names) => names.indexOf(name) === index) ?? [],
    [draftExerciseRows]
  );

  const changeRows = useCallback(
    (rows: Pick<WorkoutTemplateExercise, 'id' | 'supersetId'>[]) => {
      updateDraftRows(currentRows => reconcileDraftRows(currentRows, rows));
    },
    [updateDraftRows]
  );

  const addExercises = useCallback(
    (exercises: ExerciseListItem[]) => {
      updateDraftRows(currentRows => {
        const selectedExerciseIdSet = new Set(
          currentRows.map(row => row.templateExercise.exerciseId)
        );
        const addedExercises = exercises.filter(
          exercise => !selectedExerciseIdSet.has(exercise.id)
        );

        return [
          ...currentRows,
          ...addedExercises.map((exercise, index) => ({
            templateExercise: {
              id: generateUuid(),
              templateId: template.id,
              exerciseId: exercise.id,
              order: currentRows.length + index,
              supersetId: null
            },
            exercise
          }))
        ];
      });
    },
    [template.id, updateDraftRows]
  );

  const removeExercise = useCallback(
    (rowId: WorkoutTemplateExercise['id']) => {
      updateDraftRows(currentRows => {
        const normalizedRows = normalizeSupersetRows(
          currentRows
            .filter(row => row.templateExercise.id !== rowId)
            .map(row => ({
              id: row.templateExercise.id,
              supersetId: row.templateExercise.supersetId
            }))
        );

        return reconcileDraftRows(currentRows, normalizedRows);
      });
    },
    [updateDraftRows]
  );

  const stageCustomExercise = useCallback(
    (exercise: NewExercise) => {
      const stagedCustomExercise: StagedTemplateCustomExercise = {
        id: generateUuid(),
        name: exercise.name,
        normalizedName: normalizeExerciseName(exercise.name),
        trackingType: exercise.trackingType ?? 'weight_reps',
        isCustom: 1,
        isArchived: 0,
        createdAt: exercise.createdAt ?? Date.now()
      };

      updateDraftRows(currentRows => [
        ...currentRows,
        {
          templateExercise: {
            id: generateUuid(),
            templateId: template.id,
            exerciseId: stagedCustomExercise.id,
            order: currentRows.length,
            supersetId: null
          },
          exercise: stagedCustomExercise,
          stagedCustomExercise
        }
      ]);
    },
    [template.id, updateDraftRows]
  );

  const save = useCallback((): SaveWorkoutTemplateExerciseDraftResult => {
    if (
      !draftExerciseRows ||
      !baselineExerciseRows ||
      !hasChanges ||
      isSavingRef.current
    ) {
      return { status: 'unchanged' };
    }

    isSavingRef.current = true;
    setIsSaving(true);

    try {
      saveWorkoutTemplateExerciseDraft(db, {
        templateId: template.id,
        rows: draftExerciseRows.map(row => ({
          id: row.templateExercise.id,
          exerciseId: row.templateExercise.exerciseId,
          supersetId: row.templateExercise.supersetId
        })),
        baselineRows: baselineExerciseRows,
        stagedCustomExercises: draftExerciseRows.flatMap(row =>
          row.stagedCustomExercise ? [row.stagedCustomExercise] : []
        )
      });

      return { status: 'saved' };
    } catch (error) {
      isSavingRef.current = false;
      setIsSaving(false);

      return error instanceof WorkoutTemplateExerciseDraftConflictError
        ? { status: 'conflict', error }
        : { status: 'error', error };
    }
  }, [baselineExerciseRows, db, draftExerciseRows, hasChanges, template.id]);

  return {
    addExercises,
    changeCount,
    changeRows,
    discard,
    draftExerciseById,
    draftTemplateExercises,
    hasChanges,
    isInitialized: draftExerciseRows !== undefined,
    isSaving,
    removeExercise,
    save,
    selectedExerciseIds,
    stageCustomExercise,
    stagedCustomExerciseNames,
    start
  };
}
