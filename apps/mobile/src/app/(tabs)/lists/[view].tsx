import { Redirect, useLocalSearchParams } from 'expo-router';
import { TaskWorkspace } from '@/features/tasks/TaskWorkspace';
import { isLocalTaskList } from '@/features/lists/list-destinations';

export default function ListRoute() {
  const { view } = useLocalSearchParams<{ view: string }>();
  if (view === 'inbox') return <Redirect href="/(tabs)/inbox" />;
  if (!isLocalTaskList(view)) return <Redirect href="/(tabs)/lists" />;
  return <TaskWorkspace key={view} list={view} />;
}
