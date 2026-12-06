import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronsDownUp, ChevronsUpDown } from 'lucide-react-native';
import { useSharedValue } from 'react-native-reanimated';
import { dayKey } from '@myactivity/shared/domain/dates';
import {
  matchesTaskList,
  orderTaskList,
} from '@myactivity/shared/domain/task-lists';
import { WorkspaceScreen } from '@/components/WorkspaceScreen';
import { NativeMenu } from '@/components/ui/native-menu';
import { HeaderIconButton } from '@/components/ui/HeaderIconButton';
import { useTheme } from '@/providers/ThemeProvider';
import {
  destinations,
  type LocalTaskList,
} from '@/features/lists/list-destinations';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { TaskList } from './TaskList';

export function TaskWorkspace({ list }: { list: LocalTaskList | 'today' }) {
  const workspace = useWorkspace();
  const router = useRouter();
  const { colors } = useTheme();
  const [hideCompleted, setHideCompleted] = useState(false);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [today, setToday] = useState(dayKey);
  const headerScrollY = useSharedValue(0);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setToday(dayKey());
    });
    const timer = setInterval(() => setToday(dayKey()), 60_000);
    return () => {
      subscription.remove();
      clearInterval(timer);
    };
  }, []);
  const archived = new Set(
    workspace.projects
      .filter((project) => project.archived)
      .map((project) => project.id),
  );
  const tasks = workspace.tasks.filter(
    (task) =>
      (!task.projectId || !archived.has(task.projectId)) &&
      matchesTaskList(task, list, today, today),
  );
  orderTaskList(tasks, list);
  const parentIds = tasks
    .filter((task) => task.subtasks.length > 0)
    .map((task) => task.id);
  const anyExpanded = parentIds.some((id) => expanded.has(id));
  const { icon: ListIcon, color, title } = destinations[list];
  return (
    <WorkspaceScreen
      title={title}
      hideBack={list === 'today' || list === 'inbox'}
      headerScrollY={list === 'today' ? headerScrollY : undefined}
      titleIcon={<ListIcon size={17} color={colors[color]} />}
      list={list === 'today' || list === 'all' ? undefined : list}
      date={list === 'today' ? today : undefined}
      actions={
        list === 'today' ? (
          <HeaderIconButton
            icon={anyExpanded ? ChevronsDownUp : ChevronsUpDown}
            label={anyExpanded ? 'Collapse subtasks' : 'Expand subtasks'}
            onPress={() => setExpanded(new Set(anyExpanded ? [] : parentIds))}
          />
        ) : (
          <NativeMenu
            label="View options"
            rounded
            actions={[
              ...(list === 'all'
                ? [
                    {
                      id: 'completed',
                      title: 'Hide completed',
                      icon: 'completed' as const,
                      state: hideCompleted ? ('on' as const) : ('off' as const),
                    },
                  ]
                : []),
              { id: 'find', title: 'Quick Find' },
            ]}
            onAction={(id) => {
              if (id === 'completed') setHideCompleted((hidden) => !hidden);
              else router.push('/quick-find');
            }}
          />
        )
      }
    >
      <TaskList
        tasks={tasks}
        headerScrollY={list === 'today' ? headerScrollY : undefined}
        hideCompleted={hideCompleted}
        expanded={list === 'today' ? expanded : undefined}
        onExpandedChange={list === 'today' ? setExpanded : undefined}
        emptyTitle={list === 'today' ? 'All caught up' : 'No tasks here'}
      />
    </WorkspaceScreen>
  );
}
