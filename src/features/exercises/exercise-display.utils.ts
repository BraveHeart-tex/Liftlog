import type { ExerciseListItem } from '@/src/features/exercises/exercise.repository';

export interface ExerciseListSectionHeaderItem {
  type: 'section-header';
  id: string;
  title: string;
}

export interface ExerciseListRowItem {
  type: 'exercise';
  exercise: ExerciseListItem;
}

export type ExerciseListDataItem =
  | ExerciseListSectionHeaderItem
  | ExerciseListRowItem;

export function buildAlphabetizedExerciseListItems(
  exercises: ExerciseListItem[]
): ExerciseListDataItem[] {
  const items: ExerciseListDataItem[] = [];
  let currentLetter = '';

  exercises.forEach(exercise => {
    const letter = exercise.name.trim().charAt(0).toUpperCase() || '#';

    if (letter !== currentLetter) {
      currentLetter = letter;
      items.push({
        type: 'section-header',
        id: `section-${letter}`,
        title: letter
      });
    }

    items.push({ type: 'exercise', exercise });
  });

  return items;
}

export function matchesExerciseSearch(
  exercise: ExerciseListItem,
  normalizedQuery: string
) {
  if (normalizedQuery.length === 0) {
    return true;
  }

  return exercise.name.toLocaleLowerCase().includes(normalizedQuery);
}

export function getExerciseRowSubtitle(exercise: ExerciseListItem) {
  return exercise.isCustom === 1 ? 'Custom' : undefined;
}
