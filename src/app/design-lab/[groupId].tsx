import { ExerciseDetailScreen } from '@/src/features/design-lab/exercise-detail-screen';
import { useLocalSearchParams } from 'expo-router';

export default function DesignLabDetailRoute() {
  const { groupId } = useLocalSearchParams<{ groupId: string }>();

  return <ExerciseDetailScreen groupId={groupId} />;
}
