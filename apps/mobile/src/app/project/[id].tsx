import { useLocalSearchParams } from 'expo-router';
import { TaskWorkspace } from '@/features/tasks/TaskWorkspace';
export default function Project() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <TaskWorkspace projectId={id} />;
}
