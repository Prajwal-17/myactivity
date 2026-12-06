import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useRouter } from 'expo-router';
import { dayKey } from '@myactivity/shared/domain/dates';
import {
  matchesTaskList,
  orderTaskList,
} from '@myactivity/shared/domain/task-lists';
import { WorkspaceScreen } from '@/components/WorkspaceScreen';
import { NativeMenu } from '@/components/ui/native-menu';
import { useTheme } from '@/providers/ThemeProvider';
import {
  destinations,
  type LocalTaskList,
} from '@/features/lists/list-destinations';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { TaskList } from './TaskList';
import { UndoFeedback } from './UndoFeedback';

export function TaskWorkspace({ list }: { list: LocalTaskList | 'today' }) {
  const workspace = useWorkspace();
  const router = useRouter();
  const { colors } = useTheme();
  const [hideCompleted, setHideCompleted] = useState(false);
  const [undo, setUndo] = useState<(() => void) | null>(null);
  const [today, setToday] = useState(dayKey);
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
  const completedToday =
    list === 'today'
      ? workspace.tasks.filter(
          (task) =>
            task.completedAt !== null &&
            dayKey(new Date(task.completedAt)) === today,
        ).length
      : 0;
  const onUndo = (action: () => void) => setUndo(() => action);
  const { icon: ListIcon, color, title } = destinations[list];
  return (
    <WorkspaceScreen
      title={title}
      hideBack={list === 'today' || list === 'inbox'}
      titleIcon={<ListIcon size={17} color={colors[color]} />}
      list={list === 'today' || list === 'all' ? undefined : list}
      date={list === 'today' ? today : undefined}
      feedback={
        undo && (
          <UndoFeedback
            onUndo={() => {
              undo();
              setUndo(null);
            }}
          />
        )
      }
      actions={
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
            ...(list === 'today'
              ? [
                  {
                    id: 'logbook',
                    title: completedToday
                      ? `${completedToday} done today`
                      : 'Logbook',
                  },
                ]
              : []),
            { id: 'find', title: 'Quick Find' },
          ]}
          onAction={(id) => {
            if (id === 'completed') setHideCompleted((hidden) => !hidden);
            else router.push(id === 'logbook' ? '/logbook' : '/quick-find');
          }}
        />
      }
    >
      <TaskList
        tasks={tasks}
        hideCompleted={hideCompleted}
        emptyTitle={list === 'today' ? 'All caught up' : 'No tasks here'}
        onUndo={onUndo}
      />
    </WorkspaceScreen>
  );
}
