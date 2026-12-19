import { confirmDialog } from '@/src/components/ui/alert-dialog';
import { showSnackbar } from '@/src/components/ui/snackbar';
import type { Set } from '@/src/db/schema';
import {
  getSetValues,
  type SetValues,
  type TrackingFieldDefinition,
  type TrackingType
} from '@/src/features/progress/tracking.domain';
import type { useSettings } from '@/src/features/settings/hooks/use-settings';
import type {
  ActiveDurationPickerState,
  DraftRowState,
  DraftSetFormRow,
  PersistedEditState,
  PersistedSetFormRow,
  SetCommitResult,
  SetFormRow
} from '@/src/features/workouts/set-entry/components/set-form/set-form.types';
import {
  areSetValuesEqual,
  getHasSavedChanges,
  getInitialFieldValues,
  parseDurationMsInput,
  parseTrackingFieldValues
} from '@/src/features/workouts/set-entry/components/set-form/set-form.utils';
import { formatDurationMs } from '@/src/lib/utils/format-time.utils';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard } from 'react-native';
import { applicationUpdateExclusion } from '@/src/features/app-updates/update-exclusion';

interface UseSetFormControllerArgs {
  trackingType: TrackingType;
  trackingDefinition: {
    fields: TrackingFieldDefinition[];
  };
  weightUnit: ReturnType<typeof useSettings>['weightUnit'];
  sets: Set[];
  previousSets: Set[];
  onAddSet: (
    data: SetValues & { order: Set['order'] }
  ) => SetCommitResult | Promise<SetCommitResult>;
  onUpdateSet: (
    data: SetValues & { setId: Set['id'] }
  ) => SetCommitResult | undefined | Promise<SetCommitResult | undefined>;
  onDeleteSet: (setId: Set['id']) => void | Promise<void>;
  onRowAdded?: (rowKey: string) => void;
}

function waitForNextPaint() {
  return new Promise<void>(resolve => {
    requestAnimationFrame(() => setTimeout(resolve, 0));
  });
}

export function useSetFormController({
  trackingType,
  trackingDefinition,
  weightUnit,
  sets,
  previousSets,
  onAddSet,
  onUpdateSet,
  onDeleteSet,
  onRowAdded
}: UseSetFormControllerArgs) {
  const [draftRows, setDraftRows] = useState<DraftRowState[]>([]);
  const [draftValuesByKey, setDraftValuesByKey] = useState<
    Record<string, Record<string, string>>
  >({});
  const [persistedEditsBySetId, setPersistedEditsBySetId] = useState<
    Record<Set['id'], PersistedEditState>
  >({});
  const [pendingDeleteSetIds, setPendingDeleteSetIds] = useState<
    globalThis.Set<Set['id']>
  >(() => new Set());
  const [pendingCopyRowKeys, setPendingCopyRowKeys] = useState<
    globalThis.Set<string>
  >(() => new Set());
  // Row-local: the latest commit result of each row, kept while Exercise is mounted.
  const [personalRecordRowKeys, setPersonalRecordRowKeys] = useState<
    globalThis.Set<string>
  >(() => new Set());
  const [activeDurationPicker, setActiveDurationPicker] =
    useState<ActiveDurationPickerState | null>(null);
  const [editorRegistration] = useState(() =>
    applicationUpdateExclusion.registerEditor()
  );
  const nextDraftIndexRef = useRef(0);
  const pendingCopyRef = useRef(false);
  const copiedSetOrderToAnimateRef = useRef<Set['order'] | null>(null);
  const draftRowKeyByCreatedSetIdRef = useRef(
    new Map<Set['id'], DraftSetFormRow['key']>()
  );
  const pendingDraftRowKeyByOrderRef = useRef(
    new Map<Set['order'], DraftSetFormRow['key']>()
  );

  const liveSetIds = useMemo(() => new Set(sets.map(set => set.id)), [sets]);
  const liveSetOrders = useMemo(
    () => new Set(sets.map(set => set.order)),
    [sets]
  );
  const setById = useMemo(
    () => new Map(sets.map(set => [set.id, set])),
    [sets]
  );

  useEffect(() => {
    const syncedDraftRows = draftRows.filter(
      row => row.createdSetId !== undefined && liveSetIds.has(row.createdSetId)
    );

    if (syncedDraftRows.length === 0) {
      return;
    }

    const syncedDraftKeys = new Set(syncedDraftRows.map(row => row.key));

    for (const row of syncedDraftRows) {
      pendingDraftRowKeyByOrderRef.current.delete(row.order);
    }

    setDraftRows(currentRows =>
      currentRows.filter(row => !syncedDraftKeys.has(row.key))
    );
    setDraftValuesByKey(currentValues => {
      const nextValues = { ...currentValues };

      for (const key of syncedDraftKeys) {
        delete nextValues[key];
      }

      return nextValues;
    });
  }, [draftRows, liveSetIds]);

  useEffect(() => {
    setPersistedEditsBySetId(currentEdits => {
      let didChange = false;
      const nextEdits: Record<Set['id'], PersistedEditState> = {};

      for (const [setId, edit] of Object.entries(currentEdits)) {
        const liveSet = setById.get(setId);

        if (!liveSet) {
          didChange = true;
          continue;
        }

        if (
          edit.savedValues &&
          (edit.phase === 'saving' || edit.phase === 'awaiting_sync') &&
          areSetValuesEqual(
            trackingDefinition.fields,
            edit.savedValues,
            getSetValues(liveSet)
          )
        ) {
          didChange = true;
          continue;
        }

        nextEdits[setId] = edit;
      }

      return didChange ? nextEdits : currentEdits;
    });

    setPendingDeleteSetIds(currentIds => {
      let didChange = false;
      const nextIds = new Set<Set['id']>();

      for (const setId of currentIds) {
        if (liveSetIds.has(setId)) {
          nextIds.add(setId);
          continue;
        }

        didChange = true;
      }

      return didChange ? nextIds : currentIds;
    });
  }, [liveSetIds, setById, trackingDefinition.fields]);

  const visiblePersistedSets = useMemo(
    () => sets.filter(set => !pendingDeleteSetIds.has(set.id)),
    [pendingDeleteSetIds, sets]
  );

  const visibleDraftRows = useMemo(
    () =>
      draftRows.filter(
        row =>
          !(
            row.createdSetId !== undefined && liveSetIds.has(row.createdSetId)
          ) &&
          !(
            liveSetOrders.has(row.order) &&
            pendingDraftRowKeyByOrderRef.current.get(row.order) === row.key
          )
      ),
    [draftRows, liveSetIds, liveSetOrders]
  );

  const rows = useMemo<SetFormRow[]>(() => {
    const persistedRows: PersistedSetFormRow[] = visiblePersistedSets.map(
      (set, index) => {
        const edit = persistedEditsBySetId[set.id];
        const fieldValues =
          edit?.values ??
          getInitialFieldValues(trackingType, getSetValues(set), weightUnit);
        const validatedValues = parseTrackingFieldValues(
          fieldValues,
          trackingDefinition.fields,
          weightUnit
        );
        const hasSavedChanges = getHasSavedChanges({
          edit,
          fields: trackingDefinition.fields,
          set,
          validatedValues
        });
        const isSaving =
          edit?.phase === 'saving' || edit?.phase === 'awaiting_sync';
        const key =
          draftRowKeyByCreatedSetIdRef.current.get(set.id) ??
          pendingDraftRowKeyByOrderRef.current.get(set.order) ??
          set.id;

        return {
          fieldValues,
          hasSavedChanges,
          animateOnMount: copiedSetOrderToAnimateRef.current === set.order,
          isCommitted:
            isSaving || (set.status === 'completed' && !hasSavedChanges),
          isNewPersonalRecord: personalRecordRowKeys.has(key),
          isSaving,
          key,
          kind: 'persisted',
          order: set.order,
          phase: edit?.phase ?? 'editing',
          previousSet: previousSets[index],
          set,
          setNumber: index + 1,
          validatedValues
        };
      }
    );

    const draftRowsForView: DraftSetFormRow[] = visibleDraftRows.map(
      (draftRow, index) => {
        const fieldValues = draftValuesByKey[draftRow.key] ?? {};
        const validatedValues = parseTrackingFieldValues(
          fieldValues,
          trackingDefinition.fields,
          weightUnit
        );
        const isSaving =
          draftRow.phase === 'saving' || draftRow.phase === 'awaiting_sync';

        return {
          fieldValues,
          animateOnMount: true,
          isCommitted: isSaving,
          isNewPersonalRecord: personalRecordRowKeys.has(draftRow.key),
          isSaving,
          key: draftRow.key,
          kind: 'draft',
          order: draftRow.order,
          phase: draftRow.phase,
          previousSet: previousSets[visiblePersistedSets.length + index],
          setNumber: visiblePersistedSets.length + index + 1,
          validatedValues
        };
      }
    );

    return [...persistedRows, ...draftRowsForView];
  }, [
    draftValuesByKey,
    persistedEditsBySetId,
    personalRecordRowKeys,
    previousSets,
    trackingDefinition.fields,
    trackingType,
    visibleDraftRows,
    visiblePersistedSets,
    weightUnit
  ]);

  const activeDurationRow = activeDurationPicker
    ? rows.find(row => row.key === activeDurationPicker.rowKey)
    : undefined;
  const activeDurationValueMs =
    activeDurationRow && activeDurationPicker
      ? (parseDurationMsInput(
          activeDurationRow.fieldValues[activeDurationPicker.field.key] ?? ''
        ) ?? 0)
      : 0;
  const hasPendingCopy = pendingCopyRowKeys.size > 0;
  const hasTransientInput =
    draftRows.length > 0 || Object.keys(persistedEditsBySetId).length > 0;

  useEffect(() => {
    editorRegistration.setDirty(hasTransientInput);
  }, [editorRegistration, hasTransientInput]);

  useEffect(
    () => () => {
      editorRegistration.unregister();
    },
    [editorRegistration]
  );

  useEffect(() => {
    const copiedSetOrder = copiedSetOrderToAnimateRef.current;

    if (
      copiedSetOrder !== null &&
      sets.some(set => set.order === copiedSetOrder)
    ) {
      copiedSetOrderToAnimateRef.current = null;
    }
  }, [sets]);

  const updateFieldValue = (
    row: SetFormRow,
    field: TrackingFieldDefinition,
    value: string
  ) => {
    editorRegistration.setDirty(true);

    if (row.kind === 'draft') {
      setDraftRows(currentRows =>
        currentRows.map(currentRow =>
          currentRow.key === row.key
            ? { ...currentRow, phase: 'editing' }
            : currentRow
        )
      );
      setDraftValuesByKey(currentValues => ({
        ...currentValues,
        [row.key]: {
          ...(currentValues[row.key] ?? {}),
          [field.key]: value
        }
      }));

      return;
    }

    setPersistedEditsBySetId(currentEdits => {
      const existingEdit = currentEdits[row.set.id];
      const baselineValues =
        existingEdit?.baselineValues ??
        getInitialFieldValues(trackingType, getSetValues(row.set), weightUnit);

      return {
        ...currentEdits,
        [row.set.id]: {
          baselineValues,
          phase: 'editing',
          values: {
            ...(existingEdit?.values ?? baselineValues),
            [field.key]: value
          }
        }
      };
    });
  };

  const markPersonalRecordRow = (
    rowKey: string,
    isNewPersonalRecord: boolean
  ) => {
    setPersonalRecordRowKeys(currentKeys => {
      if (currentKeys.has(rowKey) === isNewPersonalRecord) {
        return currentKeys;
      }

      const nextKeys = new Set(currentKeys);

      if (isNewPersonalRecord) {
        nextKeys.add(rowKey);
      } else {
        nextKeys.delete(rowKey);
      }

      return nextKeys;
    });
  };

  const getNextSetOrder = () =>
    rows.reduce((nextOrder, row) => Math.max(nextOrder, row.order + 1), 0);

  const commitRowValues = async (
    row: SetFormRow,
    validatedValues: SetValues,
    fieldValues: Record<string, string>
  ) => {
    if (row.isSaving) {
      return;
    }

    if (row.kind === 'persisted') {
      const baselineValues = getInitialFieldValues(
        trackingType,
        getSetValues(row.set),
        weightUnit
      );

      setPersistedEditsBySetId(currentEdits => ({
        ...currentEdits,
        [row.set.id]: {
          baselineValues,
          phase: 'saving',
          savedValues: validatedValues,
          values: fieldValues
        }
      }));

      try {
        const result = await Promise.resolve(
          onUpdateSet({ setId: row.set.id, ...validatedValues })
        );

        if (!result) {
          setPersistedEditsBySetId(currentEdits => {
            const nextEdits = { ...currentEdits };

            delete nextEdits[row.set.id];

            return nextEdits;
          });
          showSnackbar({
            message: 'This set may have already been removed.',
            variant: 'warning'
          });

          return;
        }

        markPersonalRecordRow(row.key, result.isNewPersonalRecord);
        setPersistedEditsBySetId(currentEdits => {
          const existingEdit = currentEdits[row.set.id];

          if (!existingEdit) {
            return currentEdits;
          }

          return {
            ...currentEdits,
            [row.set.id]: {
              ...existingEdit,
              phase: 'awaiting_sync',
              savedValues: validatedValues
            }
          };
        });
      } catch (error) {
        console.error('Failed to update set', error);
        setPersistedEditsBySetId(currentEdits => {
          const existingEdit = currentEdits[row.set.id];

          if (!existingEdit) {
            return currentEdits;
          }

          return {
            ...currentEdits,
            [row.set.id]: {
              baselineValues: existingEdit.baselineValues,
              phase: 'error',
              values: existingEdit.values
            }
          };
        });
        showSnackbar({
          message: 'Could not save set. Please try again.',
          actionLabel: 'Retry',
          onAction: () => commitRowValues(row, validatedValues, fieldValues),
          variant: 'danger'
        });
      }

      return;
    }

    setDraftRows(currentRows =>
      currentRows.map(currentRow =>
        currentRow.key === row.key
          ? { ...currentRow, phase: 'saving' }
          : currentRow
      )
    );
    pendingDraftRowKeyByOrderRef.current.set(row.order, row.key);

    try {
      const { set: createdSet, isNewPersonalRecord } = await Promise.resolve(
        onAddSet({ ...validatedValues, order: row.order })
      );

      draftRowKeyByCreatedSetIdRef.current.set(createdSet.id, row.key);
      markPersonalRecordRow(row.key, isNewPersonalRecord);

      setDraftRows(currentRows =>
        currentRows.map(currentRow =>
          currentRow.key === row.key
            ? {
                ...currentRow,
                createdSetId: createdSet.id,
                phase: 'awaiting_sync'
              }
            : currentRow
        )
      );
    } catch (error) {
      console.error('Failed to add set', error);
      pendingDraftRowKeyByOrderRef.current.delete(row.order);
      setDraftRows(currentRows =>
        currentRows.map(currentRow =>
          currentRow.key === row.key
            ? { ...currentRow, phase: 'error' }
            : currentRow
        )
      );
      showSnackbar({
        message: 'Could not add set. Please try again.',
        variant: 'danger'
      });
    }
  };

  const commitRow = async (row: SetFormRow) => {
    if (!row.validatedValues) {
      return;
    }

    await commitRowValues(row, row.validatedValues, row.fieldValues);
  };

  const copyRow = async (row: SetFormRow) => {
    if (
      row.isSaving ||
      hasPendingCopy ||
      pendingCopyRef.current ||
      !row.validatedValues
    ) {
      return;
    }

    pendingCopyRef.current = true;
    const copiedSetOrder = getNextSetOrder();
    const copiedRowKey = `draft-${nextDraftIndexRef.current}`;

    nextDraftIndexRef.current += 1;
    copiedSetOrderToAnimateRef.current = copiedSetOrder;
    pendingDraftRowKeyByOrderRef.current.set(copiedSetOrder, copiedRowKey);
    setDraftValuesByKey(currentValues => ({
      ...currentValues,
      [copiedRowKey]: { ...row.fieldValues }
    }));
    setDraftRows(currentRows => [
      ...currentRows,
      { key: copiedRowKey, order: copiedSetOrder, phase: 'saving' }
    ]);
    onRowAdded?.(copiedRowKey);
    setPendingCopyRowKeys(currentKeys => {
      const nextKeys = new Set(currentKeys);

      nextKeys.add(row.key);

      return nextKeys;
    });

    try {
      // Display the copied row before synchronous SQLite work runs on JS.
      await waitForNextPaint();
      const { set: createdSet, isNewPersonalRecord } = await Promise.resolve(
        onAddSet({ ...row.validatedValues, order: copiedSetOrder })
      );

      draftRowKeyByCreatedSetIdRef.current.set(createdSet.id, copiedRowKey);
      markPersonalRecordRow(copiedRowKey, isNewPersonalRecord);
      setDraftRows(currentRows =>
        currentRows.map(currentRow =>
          currentRow.key === copiedRowKey
            ? {
                ...currentRow,
                createdSetId: createdSet.id,
                phase: 'awaiting_sync'
              }
            : currentRow
        )
      );
    } catch (error) {
      console.error('Failed to copy set', error);
      copiedSetOrderToAnimateRef.current = null;
      pendingDraftRowKeyByOrderRef.current.delete(copiedSetOrder);
      setDraftRows(currentRows =>
        currentRows.filter(currentRow => currentRow.key !== copiedRowKey)
      );
      setDraftValuesByKey(currentValues => {
        const nextValues = { ...currentValues };

        delete nextValues[copiedRowKey];

        return nextValues;
      });
      showSnackbar({
        message: 'Could not copy set. Please try again.',
        variant: 'danger'
      });
    } finally {
      pendingCopyRef.current = false;
      setPendingCopyRowKeys(currentKeys => {
        if (!currentKeys.has(row.key)) {
          return currentKeys;
        }

        const nextKeys = new Set(currentKeys);

        nextKeys.delete(row.key);

        return nextKeys;
      });
    }
  };

  const deletePersistedRow = (row: PersistedSetFormRow) => {
    if (row.isSaving) {
      return;
    }

    void confirmDialog({
      title: 'Delete set?',
      message: 'This set will be removed from the workout.',
      confirmLabel: 'Delete',
      destructive: true
    }).then(confirmed => {
      if (!confirmed) {
        return;
      }

      setPendingDeleteSetIds(currentIds => {
        const nextIds = new Set(currentIds);

        nextIds.add(row.set.id);

        return nextIds;
      });

      void (async () => {
        try {
          await waitForNextPaint();
          await Promise.resolve(onDeleteSet(row.set.id));
          showSnackbar({ message: 'Set deleted.', variant: 'success' });
        } catch (error) {
          console.error('Failed to delete set', error);
          setPendingDeleteSetIds(currentIds => {
            if (!currentIds.has(row.set.id)) {
              return currentIds;
            }

            const nextIds = new Set(currentIds);

            nextIds.delete(row.set.id);

            return nextIds;
          });
          showSnackbar({
            message: 'Could not delete set. Please try again.',
            variant: 'danger'
          });
        }
      })();
    });
  };

  const deleteDraftRow = (row: DraftSetFormRow) => {
    if (row.isSaving) {
      return;
    }

    setDraftRows(currentRows =>
      currentRows.filter(currentRow => currentRow.key !== row.key)
    );
    setDraftValuesByKey(currentValues => {
      const nextValues = { ...currentValues };

      delete nextValues[row.key];

      return nextValues;
    });
  };

  const deleteRow = (row: SetFormRow) => {
    if (row.kind === 'persisted') {
      deletePersistedRow(row);

      return;
    }

    deleteDraftRow(row);
  };

  const addDraftRow = () => {
    editorRegistration.setDirty(true);

    const nextDraftKey = `draft-${nextDraftIndexRef.current}`;
    const nextOrder = getNextSetOrder();

    nextDraftIndexRef.current += 1;
    setDraftRows(currentRows => [
      ...currentRows,
      { key: nextDraftKey, order: nextOrder, phase: 'editing' }
    ]);
    onRowAdded?.(nextDraftKey);
  };

  const confirmDuration = (durationMs: number) => {
    if (!activeDurationPicker || !activeDurationRow) {
      return;
    }

    const formattedDuration = formatDurationMs(durationMs);
    const nextFieldValues = {
      ...activeDurationRow.fieldValues,
      [activeDurationPicker.field.key]: formattedDuration
    };
    const nextValidatedValues = parseTrackingFieldValues(
      nextFieldValues,
      trackingDefinition.fields,
      weightUnit
    );
    const canAutoCommitDuration =
      !activeDurationRow.isSaving &&
      (activeDurationRow.kind === 'draft' ||
        activeDurationRow.set.status !== 'completed');

    updateFieldValue(
      activeDurationRow,
      activeDurationPicker.field,
      formattedDuration
    );

    if (canAutoCommitDuration && nextValidatedValues) {
      void commitRowValues(
        activeDurationRow,
        nextValidatedValues,
        nextFieldValues
      );
    }
  };

  const openDurationPicker = (
    row: SetFormRow,
    field: TrackingFieldDefinition
  ) => {
    Keyboard.dismiss();
    setActiveDurationPicker({
      rowKey: row.key,
      field
    });
  };

  const closeDurationPicker = () => {
    setActiveDurationPicker(null);
  };

  return {
    rows,
    hasPendingCopy,
    activeDurationPicker,
    activeDurationValueMs,
    updateFieldValue,
    commitRow,
    copyRow,
    deleteRow,
    addDraftRow,
    openDurationPicker,
    closeDurationPicker,
    confirmDuration
  };
}
