import type { NewExercise } from '@/src/db/schema';
import { normalizeExerciseName } from '@/src/features/exercises/exercise-name.utils';
import { useExerciseActions } from '@/src/features/exercises/hooks/use-exercise-actions';
import type { TrackingType } from '@/src/features/progress/tracking.domain';
import { useCallback, useState } from 'react';

interface UseCustomExerciseFormResult {
  name: string;
  trackingType: TrackingType;
  nameError?: string;
  setName: (name: string) => void;
  setTrackingType: (trackingType: TrackingType) => void;
  submit: () => NewExercise | null;
  reportNameConflict: () => void;
  reset: () => void;
}

interface UseCustomExerciseFormParams {
  initialName?: string;
  reservedNames?: string[];
}

const DEFAULT_TRACKING_TYPE: TrackingType = 'weight_reps';

export function useCustomExerciseForm({
  initialName = '',
  reservedNames = []
}: UseCustomExerciseFormParams = {}): UseCustomExerciseFormResult {
  const { hasCustomExerciseNameConflict } = useExerciseActions();
  const [name, setName] = useState(initialName);
  const [trackingType, setTrackingType] = useState<TrackingType>(
    DEFAULT_TRACKING_TYPE
  );
  const [attemptedSubmit, setAttemptedSubmit] = useState(false);
  const [hasDuplicateName, setHasDuplicateName] = useState(false);

  const trimmedName = name.trim();

  const nameError =
    attemptedSubmit && trimmedName.length === 0
      ? 'Name is required'
      : attemptedSubmit && hasDuplicateName
        ? 'An exercise with this name already exists'
        : undefined;
  const updateName = useCallback((nextName: string) => {
    setName(nextName);
    setHasDuplicateName(false);
  }, []);

  const submit = useCallback((): NewExercise | null => {
    setAttemptedSubmit(true);

    const hasNameConflict =
      trimmedName.length > 0 &&
      (hasCustomExerciseNameConflict(undefined, trimmedName) ||
        reservedNames.some(
          reservedName =>
            normalizeExerciseName(reservedName) ===
            normalizeExerciseName(trimmedName)
        ));

    setHasDuplicateName(hasNameConflict);

    if (trimmedName.length === 0 || hasNameConflict) {
      return null;
    }

    return {
      name: trimmedName,
      trackingType,
      isCustom: 1,
      isArchived: 0
    };
  }, [hasCustomExerciseNameConflict, reservedNames, trackingType, trimmedName]);

  const reset = useCallback(() => {
    setName(initialName);
    setTrackingType(DEFAULT_TRACKING_TYPE);
    setAttemptedSubmit(false);
    setHasDuplicateName(false);
  }, [initialName]);

  const reportNameConflict = useCallback(() => {
    setAttemptedSubmit(true);
    setHasDuplicateName(true);
  }, []);

  return {
    name,
    trackingType,
    nameError,
    setName: updateName,
    setTrackingType,
    submit,
    reportNameConflict,
    reset
  };
}
