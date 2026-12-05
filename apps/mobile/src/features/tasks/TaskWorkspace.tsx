import { useEffect, useState } from 'react';
import { AppState, View } from 'react-native';
import { useRouter } from 'expo-router';
import { dayKey } from '@myactivity/shared/domain/dates';
import {
  matchesTaskList,
  orderTaskList,
} from '@myactivity/shared/domain/task-lists';
import { WorkspaceScreen } from '@/components/WorkspaceScreen';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import {
  destinations,
  type LocalTaskList,
} from '@/features/lists/list-destinations';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { TaskList } from './TaskList';
import { TaskBoard } from './TaskBoard';
import { ViewOptions } from './ViewOptions';
import { UndoFeedback } from './UndoFeedback';

export function TaskWorkspace({ list }: { list: LocalTaskList | 'today' }) {
  const workspace = useWorkspace();
  const router = useRouter();
  const [board, setBoard] = useState(false);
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
  return (
    <WorkspaceScreen
      title={destinations[list].title}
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
        <ViewOptions
          board={board}
          setBoard={setBoard}
          hideCompleted={hideCompleted}
          setHideCompleted={setHideCompleted}
        />
      }
    >
      {completedToday > 0 && (
        <View className="px-4">
          <Button
            variant="ghost"
            className="self-start"
            onPress={() => router.push('/logbook')}
          >
            <Text className="text-sm text-muted-foreground">
              {completedToday} done today
            </Text>
          </Button>
        </View>
      )}
      {board ? (
        <TaskBoard
          columns={[
            { title: 'To do', tasks: tasks.filter((task) => !task.done) },
            ...(!hideCompleted
              ? [{ title: 'Done', tasks: tasks.filter((task) => task.done) }]
              : []),
          ]}
          onUndo={onUndo}
        />
      ) : (
        <TaskList
          tasks={tasks}
          hideCompleted={hideCompleted}
          emptyTitle={list === 'today' ? 'All caught up' : 'No tasks here'}
          onUndo={onUndo}
        />
      )}
    </WorkspaceScreen>
  );
}
