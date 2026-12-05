import { useLocalSearchParams } from 'expo-router';
import { ProjectScreen } from '@/features/projects/ProjectScreen';
export default function Project() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ProjectScreen projectId={id} />;
}
