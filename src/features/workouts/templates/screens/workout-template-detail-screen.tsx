import { confirmDialog } from '@/src/components/ui/alert-dialog';
import { BackButton } from '@/src/components/ui/back-button';
import { Button } from '@/src/components/ui/button';
import { EmptyState } from '@/src/components/ui/empty-state';
import { Icon } from '@/src/components/ui/icon';
import { LoadingState } from '@/src/components/ui/loading-state';
import { Screen } from '@/src/components/ui/screen';
import { showSnackbar } from '@/src/components/ui/snackbar';
import { Text } from '@/src/components/ui/text';
import { getExerciseRowSubtitle } from '@/src/features/exercises/exercise-display.utils';
import { ActiveWorkoutEditHeader } from '@/src/features/workouts/shared/components/active-workout-edit-header';
import { ActiveWorkoutExercisePickerSheet } from '@/src/features/workouts/exercise-selection/components/active-workout-exercise-picker-sheet';
import { CreateCustomExerciseSheet } from '@/src/features/workouts/exercise-selection/components/create-custom-exercise-sheet';
import { ReplaceWorkoutDialog } from '@/src/features/workouts/active/components/replace-workout-dialog';
import { NewTemplateExerciseList } from '@/src/features/workouts/templates/components/new-template-exercise-list';
import { NewTemplateExerciseRow } from '@/src/features/workouts/templates/components/new-template-exercise-row';
import { RenameTemplateSheet } from '@/src/features/workouts/templates/components/rename-template-sheet';
import { SupersetExerciseGroup } from '@/src/features/workouts/shared/components/superset-exercise-group';
import { WorkoutTemplateActionsSheet } from '@/src/features/workouts/templates/components/workout-template-actions-sheet';
import { useWorkoutTemplateDetail } from '@/src/features/workouts/templates/hooks/use-workout-template-detail';
import { useWorkoutTemplateExerciseDraft } from '@/src/features/workouts/templates/hooks/use-workout-template-exercise-draft';
import {
  getSupersetLabelByRowId,
  groupSupersetBlocks
} from '@/src/features/workouts/shared/superset.utils';
import { triggerWorkoutEditModeHaptics } from '@/src/features/workouts/shared/workout.haptics';
import { cn } from '@/src/lib/utils/cn.utils';
import {
  triggerHapticMedium,
  triggerHapticWarning
} from '@/src/lib/haptics/haptics';
import { usePreventRemove } from '@react-navigation/native';
import { Stack, router } from 'expo-router';
import {
  ClipboardListIcon,
  DumbbellIcon,
  EllipsisIcon,
  PencilIcon,
  PlusIcon
} from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import {
  Keyboard,
  Pressable,
  View,
  type AccessibilityActionEvent
} from 'react-native';

export function WorkoutTemplateDetailScreen({
  templateId
}: {
  templateId?: string;
}) {
  const detail = useWorkoutTemplateDetail(templateId);

  if (templateId && detail.isLoading) {
    return (
      <Screen withPadding={false}>
        <LoadingState label="Loading template..." />
      </Screen>
    );
  }

  if (!detail.template) {
    return (
      <Screen
        withPadding={false}
        contentClassName="items-center justify-center px-6"
      >
        <Text variant="h3" className="text-center">
          Template not found
        </Text>
        <Text variant="small" tone="muted" className="mt-2 text-center">
          This template may have been deleted.
        </Text>
        <BackButton variant="text" className="mt-6">
          Back to workouts
        </BackButton>
      </Screen>
    );
  }

  return (
    <WorkoutTemplateDetailLoaded
      detail={{ ...detail, template: detail.template }}
    />
  );
}

interface WorkoutTemplateDetailLoadedProps {
  detail: ReturnType<typeof useWorkoutTemplateDetail> & {
    template: NonNullable<
      ReturnType<typeof useWorkoutTemplateDetail>['template']
    >;
  };
}

function WorkoutTemplateDetailLoaded({
  detail
}: WorkoutTemplateDetailLoadedProps) {
  const [isActionSheetOpen, setIsActionSheetOpen] = useState(false);
  const [isRenameSheetOpen, setIsRenameSheetOpen] = useState(false);
  const [isReplaceDialogOpen, setIsReplaceDialogOpen] = useState(false);
  const [isEditingExercises, setIsEditingExercises] = useState(false);
  const [isExercisePickerOpen, setIsExercisePickerOpen] = useState(false);
  const [isCreateCustomExerciseOpen, setIsCreateCustomExerciseOpen] =
    useState(false);
  const [initialCustomExerciseName, setInitialCustomExerciseName] =
    useState('');

  const {
    activeWorkout,
    template,
    templateExerciseRows,
    exerciseById,
    isLoadingExercises,
    startWorkoutFromTemplate,
    discardActiveWorkoutAndStartTemplate,
    resumeWorkout,
    renameTemplate,
    removeTemplate
  } = detail;
  const exerciseDraft = useWorkoutTemplateExerciseDraft({
    template,
    templateExerciseRows,
    exerciseById
  });
  const {
    addExercises,
    changeRows,
    discard: discardExerciseDraft,
    draftTemplateExercises,
    hasChanges: hasExerciseChanges,
    isSaving: isSavingExercises,
    removeExercise: removeDraftExercise,
    save: saveExerciseDraft,
    selectedExerciseIds,
    stageCustomExercise,
    stagedCustomExerciseNames,
    start: startExerciseDraft
  } = exerciseDraft;
  const exerciseCount = templateExerciseRows.length;
  const supersetLabelByTemplateExerciseId = useMemo(() => {
    return getSupersetLabelByRowId(templateExerciseRows);
  }, [templateExerciseRows]);
  const supersetBlocks = useMemo(
    () => groupSupersetBlocks(templateExerciseRows),
    [templateExerciseRows]
  );
  const exerciseSegments = useMemo(() => {
    const segments: (
      | {
          type: 'singles';
          rows: (typeof templateExerciseRows)[number][];
        }
      | {
          type: 'superset';
          block: (typeof supersetBlocks)[number];
        }
    )[] = [];

    supersetBlocks.forEach(block => {
      if (block.supersetId) {
        segments.push({ type: 'superset', block });

        return;
      }

      const previousSegment = segments[segments.length - 1];

      if (previousSegment?.type === 'singles') {
        previousSegment.rows.push(block.rows[0]);
      } else {
        segments.push({ type: 'singles', rows: [block.rows[0]] });
      }
    });

    return segments;
  }, [supersetBlocks]);
  const templateExerciseIndexById = useMemo(
    () =>
      new Map(
        templateExerciseRows.map((templateExercise, index) => [
          templateExercise.id,
          index
        ])
      ),
    [templateExerciseRows]
  );
  const canSaveExercises = hasExerciseChanges && !isSavingExercises;
  const openActions = useCallback(() => setIsActionSheetOpen(true), []);
  const closeActions = useCallback(() => setIsActionSheetOpen(false), []);
  const openRenameSheet = useCallback(() => setIsRenameSheetOpen(true), []);
  const closeRenameSheet = useCallback(() => setIsRenameSheetOpen(false), []);
  const closeReplaceDialog = useCallback(
    () => setIsReplaceDialogOpen(false),
    []
  );
  const openExercisePicker = useCallback(
    () => setIsExercisePickerOpen(true),
    []
  );
  const closeExercisePicker = useCallback(
    () => setIsExercisePickerOpen(false),
    []
  );
  const openCreateCustomExercise = useCallback((initialName?: string) => {
    Keyboard.dismiss();
    setInitialCustomExerciseName(initialName ?? '');
    setIsExercisePickerOpen(false);
    setIsCreateCustomExerciseOpen(true);
  }, []);
  const closeCreateCustomExercise = useCallback(
    () => setIsCreateCustomExerciseOpen(false),
    []
  );

  const handleStartWorkout = () => {
    if (activeWorkout) {
      setIsReplaceDialogOpen(true);

      return;
    }

    startWorkoutFromTemplate();
  };

  const handleRenameTemplate = useCallback(
    (nextTemplateId: string, name: string) =>
      Boolean(renameTemplate(nextTemplateId, name)),
    [renameTemplate]
  );

  const resumeWorkoutFromReplaceDialog = useCallback(() => {
    setIsReplaceDialogOpen(false);
    resumeWorkout();
  }, [resumeWorkout]);

  const discardAndStartFromReplaceDialog = useCallback(() => {
    setIsReplaceDialogOpen(false);
    discardActiveWorkoutAndStartTemplate();
  }, [discardActiveWorkoutAndStartTemplate]);

  const enterExerciseEditMode = (shouldTriggerHaptics = false) => {
    if (isLoadingExercises || isEditingExercises) {
      return;
    }

    if (shouldTriggerHaptics) {
      triggerWorkoutEditModeHaptics();
    }

    startExerciseDraft();
    setIsEditingExercises(true);
  };

  const enterExerciseEditModeFromRow = () => {
    enterExerciseEditMode(true);
  };

  const exerciseEditRowProps = {
    accessibilityRole: 'button' as const,
    accessibilityActions: [{ name: 'editExercises', label: 'Edit exercises' }],
    onAccessibilityAction: (event: AccessibilityActionEvent) => {
      if (event.nativeEvent.actionName === 'editExercises') {
        enterExerciseEditModeFromRow();
      }
    },
    onLongPress: enterExerciseEditModeFromRow
  };

  const exitExerciseEditMode = () => {
    discardExerciseDraft();
    setIsEditingExercises(false);
  };

  const confirmDiscardExerciseChanges = () => {
    if (!hasExerciseChanges) {
      exitExerciseEditMode();

      return;
    }

    void confirmDialog({
      title: 'Discard changes?',
      message: 'Your exercise changes will be lost.',
      confirmLabel: 'Discard',
      destructive: true
    }).then(confirmed => {
      if (confirmed) {
        exitExerciseEditMode();
      }
    });
  };

  const saveExerciseChanges = () => {
    if (!canSaveExercises) {
      return;
    }

    const result = saveExerciseDraft();

    if (result.status === 'saved') {
      triggerHapticMedium('template exercise edits');
      exitExerciseEditMode();

      return;
    }

    if (result.status === 'unchanged') {
      return;
    }

    console.error('Failed to update template exercises', result.error);
    showSnackbar({
      message:
        result.status === 'conflict'
          ? 'The template or exercise library changed. Your draft was kept; review it and try again.'
          : 'Your draft was kept. Please try again.',
      variant: result.status === 'conflict' ? 'warning' : 'danger'
    });
  };

  usePreventRemove(isEditingExercises, confirmDiscardExerciseChanges);

  const confirmDeleteTemplate = useCallback(() => {
    void confirmDialog({
      title: 'Delete template?',
      message: `"${template.name}" will be removed from your saved templates.`,
      confirmLabel: 'Delete',
      destructive: true
    }).then(confirmed => {
      if (!confirmed) {
        return;
      }

      try {
        if (!removeTemplate(template.id)) {
          showSnackbar({
            message: 'This template may have already been deleted.',
            variant: 'warning'
          });

          return;
        }

        triggerHapticWarning('template deletion');
        showSnackbar({ message: 'Template deleted.', variant: 'success' });

        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace('/workout');
        }
      } catch (error) {
        console.error('Failed to delete template', error);
        showSnackbar({
          message: 'Could not delete template. Please try again.',
          variant: 'danger'
        });
      }
    });
  }, [removeTemplate, template.id, template.name]);

  const reorderDraftExercises = useCallback(
    (rows: typeof draftTemplateExercises) => {
      changeRows(
        rows.map(row => ({
          id: row.id,
          supersetId: row.supersetId
        }))
      );
    },
    [changeRows]
  );

  if (isEditingExercises) {
    return (
      <Screen
        withPadding={false}
        edges={[]}
        footer={
          draftTemplateExercises.length > 0 ? (
            <Button
              variant="secondary"
              size="sm"
              fullWidth
              leftIcon={<Icon as={PlusIcon} size="sm" tone="foreground" />}
              onPress={openExercisePicker}
            >
              Add exercise
            </Button>
          ) : undefined
        }
      >
        <ActiveWorkoutEditHeader
          workoutName={template.name}
          canSave={canSaveExercises}
          isSaving={isSavingExercises}
          onCancel={confirmDiscardExerciseChanges}
          onSave={saveExerciseChanges}
        />

        {draftTemplateExercises.length === 0 ? (
          <View className="flex-1 px-4 pb-6">
            <EmptyState>
              <EmptyState.Icon as={ClipboardListIcon} size="md" />
              <EmptyState.Title variant="bodyMedium">
                No exercises added
              </EmptyState.Title>
              <EmptyState.Description>
                Add exercises to this template or save it empty.
              </EmptyState.Description>
              <EmptyState.Action>
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<Icon as={PlusIcon} size="sm" tone="primary" />}
                  onPress={openExercisePicker}
                >
                  Add exercise
                </Button>
              </EmptyState.Action>
            </EmptyState>
          </View>
        ) : (
          <NewTemplateExerciseList
            rows={draftTemplateExercises}
            onDeleteExercise={removeDraftExercise}
            onReorderExercises={reorderDraftExercises}
          />
        )}

        {isExercisePickerOpen ? (
          <ActiveWorkoutExercisePickerSheet
            mode="multiple"
            isOpen
            multipleDescription="Choose exercises to add to this template draft."
            selectedExerciseIds={selectedExerciseIds}
            onClose={closeExercisePicker}
            onSelectExercises={addExercises}
            onCreateCustomExercise={openCreateCustomExercise}
          />
        ) : null}

        {isCreateCustomExerciseOpen ? (
          <CreateCustomExerciseSheet
            isOpen
            initialName={initialCustomExerciseName}
            description="Add it to this draft. It will be created when you save the template."
            saveLabel="Add to draft"
            reservedNames={stagedCustomExerciseNames}
            onClose={closeCreateCustomExercise}
            onSave={exercise => {
              stageCustomExercise(exercise);
              setIsCreateCustomExerciseOpen(false);
            }}
          />
        ) : null}
      </Screen>
    );
  }

  return (
    <Screen
      scroll
      withPadding
      edges={[]}
      footer={
        <Button
          fullWidth
          leftIcon={<Icon as={DumbbellIcon} tone="primaryForeground" />}
          onPress={handleStartWorkout}
        >
          Start workout
        </Button>
      }
    >
      <Stack.Screen
        options={{
          title: 'Template',
          headerBackVisible: true,
          headerLeft: undefined,
          headerTitleAlign: undefined,
          headerRight: () => (
            <Button
              variant="ghost"
              size="icon"
              accessibilityLabel="Template actions"
              onPress={openActions}
            >
              <Icon as={EllipsisIcon} size="lg" tone="foreground" />
            </Button>
          )
        }}
      />

      <View className="gap-1">
        <Text variant="h2">{template.name}</Text>
        <Text variant="small" tone="muted">
          {exerciseCount === 1 ? '1 exercise' : `${exerciseCount} exercises`}
        </Text>
      </View>

      <View className="mt-6">
        <View className="flex-row items-center justify-between">
          <Text variant="overline" tone="muted" className="tracking-widest">
            EXERCISES
          </Text>
          <Button
            variant="ghost"
            size="sm"
            className="min-h-0 px-0 py-0"
            textClassName="text-primary-text text-sm"
            disabled={isLoadingExercises}
            leftIcon={<Icon as={PencilIcon} tone="primary" size="sm" />}
            onPress={() => enterExerciseEditMode()}
          >
            Edit
          </Button>
        </View>

        {templateExerciseRows.length === 0 ? (
          <EmptyState className="mt-3 py-8">
            <EmptyState.Title variant="bodyMedium">
              No exercises saved in this template.
            </EmptyState.Title>
          </EmptyState>
        ) : (
          <View className="mt-3">
            {exerciseSegments.map((segment, segmentIndex) => {
              const renderGroupedExerciseRow = (
                templateExercise: (typeof templateExerciseRows)[number]
              ) => (
                <Pressable
                  key={templateExercise.id}
                  className="flex-1"
                  {...exerciseEditRowProps}
                >
                  <NewTemplateExerciseRow
                    exercise={exerciseById.get(templateExercise.exerciseId)}
                    isDragging={false}
                    className="flex-1"
                  />
                </Pressable>
              );

              if (segment.type === 'superset') {
                const { block } = segment;

                return (
                  <View
                    key={block.id}
                    className={cn(segmentIndex > 0 && 'mt-3')}
                  >
                    <SupersetExerciseGroup
                      rows={block.rows}
                      supersetLabel={
                        supersetLabelByTemplateExerciseId.get(
                          block.rows[0].id
                        ) ?? 'Superset'
                      }
                      renderRow={({ row }) => renderGroupedExerciseRow(row)}
                    />
                  </View>
                );
              }

              return (
                <View
                  key={segment.rows[0].id}
                  className={cn(
                    'border-border border-t',
                    segmentIndex > 0 && 'mt-3'
                  )}
                >
                  {segment.rows.map(templateExercise => {
                    const exercise = exerciseById.get(
                      templateExercise.exerciseId
                    );
                    const exerciseSubtitle = exercise
                      ? getExerciseRowSubtitle(exercise)
                      : undefined;
                    const exerciseIndex =
                      templateExerciseIndexById.get(templateExercise.id) ?? 0;

                    return (
                      <Pressable
                        key={templateExercise.id}
                        className="w-full"
                        {...exerciseEditRowProps}
                      >
                        {({ pressed }) => (
                          <View
                            className={cn(
                              'border-border min-h-[72px] flex-row items-center gap-3 border-b py-2',
                              pressed && 'bg-secondary'
                            )}
                          >
                            <View className="w-9 shrink-0 items-center">
                              <Text
                                variant="small"
                                tone="muted"
                                weight="medium"
                              >
                                {exerciseIndex + 1}
                              </Text>
                            </View>
                            <View className="min-w-0 flex-1">
                              <Text variant="bodyMedium" numberOfLines={1}>
                                {exercise?.name ?? 'Unknown exercise'}
                              </Text>
                              {exerciseSubtitle ? (
                                <Text
                                  variant="caption"
                                  tone="muted"
                                  className="mt-1"
                                >
                                  {exerciseSubtitle}
                                </Text>
                              ) : null}
                            </View>
                          </View>
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              );
            })}
          </View>
        )}
      </View>

      {isRenameSheetOpen ? (
        <RenameTemplateSheet
          isOpen
          templateId={template.id}
          initialName={template.name}
          onClose={closeRenameSheet}
          onSubmit={handleRenameTemplate}
        />
      ) : null}

      {isActionSheetOpen ? (
        <WorkoutTemplateActionsSheet
          isOpen
          onClose={closeActions}
          onRename={openRenameSheet}
          onDelete={confirmDeleteTemplate}
        />
      ) : null}

      {activeWorkout ? (
        <ReplaceWorkoutDialog
          isOpen={isReplaceDialogOpen}
          onClose={closeReplaceDialog}
          activeWorkoutName={activeWorkout.name}
          templateName={template.name}
          onResume={resumeWorkoutFromReplaceDialog}
          onDiscardAndStart={discardAndStartFromReplaceDialog}
        />
      ) : null}
    </Screen>
  );
}
