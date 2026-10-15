import { useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import type { MenuAction } from '@expo/ui/community/menu';
import type { Task } from '@todo/domain';
import { WorkspaceScreen } from '@/components/WorkspaceScreen';
import { NativeMenu } from '@/components/ui/native-menu';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useWorkspace } from '@/providers/WorkspaceProvider';
import { TaskList } from './TaskList';

export function TaskWorkspace({ projectId }: { projectId?: string }) {
  const workspace = useWorkspace();
  const router = useRouter();
  const project = workspace.projects.find(
    (project) => project.id === projectId,
  );
  const [board, setBoard] = useState(false);
  const [hideCompleted, setHideCompleted] = useState(false);
  const [undo, setUndo] = useState<(() => void) | null>(null);
  const tasks = workspace.tasks.filter(
    (task) => task.projectId === (projectId ?? null),
  );
  return (
    <WorkspaceScreen
      title={projectId ? (project?.name ?? 'Project') : 'Someday'}
      projectId={projectId}
      actions={
        <ViewOptions
          board={board}
          setBoard={setBoard}
          hideCompleted={hideCompleted}
          setHideCompleted={setHideCompleted}
          extraActions={project ? [{ id: 'edit', title: 'Edit project' }] : []}
          onExtraAction={() =>
            router.push({
              pathname: '/project/edit',
              params: { id: project!.id },
            })
          }
        />
      }
    >
      {projectId && workspace.ready && !project ? (
        <Text className="px-5 py-8 text-muted-foreground">
          This project is unavailable. Return to Projects and refresh.
        </Text>
      ) : board ? (
        <TaskBoard
          columns={[
            { title: 'To do', tasks: tasks.filter((task) => !task.done) },
            ...(!hideCompleted
              ? [{ title: 'Done', tasks: tasks.filter((task) => task.done) }]
              : []),
          ]}
          onUndo={(action) => setUndo(() => action)}
        />
      ) : (
        <TaskList
          tasks={tasks}
          hideCompleted={hideCompleted}
          onUndo={(action) => setUndo(() => action)}
        />
      )}
      {undo && (
        <UndoFeedback
          onUndo={() => {
            undo();
            setUndo(null);
          }}
        />
      )}
    </WorkspaceScreen>
  );
}
export function UndoFeedback({ onUndo }: { onUndo: () => void }) {
  const workspace = useWorkspace();
  return (
    <View className="absolute bottom-4 left-4 max-w-[70%] flex-row items-center rounded-lg border border-border bg-popover pl-3">
      <Text className="text-xs text-muted-foreground">Task updated</Text>
      <Button variant="link" disabled={!workspace.online} onPress={onUndo}>
        <Text>Undo</Text>
      </Button>
    </View>
  );
}
export function ViewOptions({
  board,
  setBoard,
  hideCompleted,
  setHideCompleted,
  extraActions = [],
  onExtraAction,
}: {
  board: boolean;
  setBoard: (value: boolean) => void;
  hideCompleted: boolean;
  setHideCompleted: (value: boolean) => void;
  extraActions?: MenuAction[];
  onExtraAction?: (id: string) => void;
}) {
  return (
    <NativeMenu
      actions={[
        {
          id: 'layout',
          title: 'View',
          displayInline: true,
          subactions: [
            { id: 'list', title: 'List', state: !board ? 'on' : 'off' },
            { id: 'board', title: 'Board', state: board ? 'on' : 'off' },
          ],
        },
        {
          id: 'completed',
          title: 'Hide completed',
          state: hideCompleted ? 'on' : 'off',
        },
        ...extraActions,
      ]}
      onAction={(action) => {
        if (action === 'list' || action === 'board')
          setBoard(action === 'board');
        else if (action === 'completed') setHideCompleted(!hideCompleted);
        else onExtraAction?.(action);
      }}
    />
  );
}
export function TaskBoard({
  columns,
  onUndo,
}: {
  columns: { title: string; tasks: Task[] }[];
  onUndo?: (action: () => void) => void;
}) {
  const { width } = useWindowDimensions();
  const columnWidth = Math.min(360, width - 40);
  return (
    <ScrollView
      style={{ flex: 1 }}
      horizontal
      snapToInterval={columnWidth + 12}
      decelerationRate="fast"
      contentContainerStyle={{
        paddingHorizontal: 16,
        gap: 12,
        paddingBottom: 12,
      }}
      showsHorizontalScrollIndicator={false}
    >
      {columns.map((column, index) => (
        <View
          key={index}
          style={{ width: columnWidth }}
          className="flex-1 rounded-xl bg-secondary pt-4"
        >
          <Text role="heading" className="px-4 pb-3 font-medium text-sm">
            {column.title}
          </Text>
          <TaskList tasks={column.tasks} onUndo={onUndo} />
        </View>
      ))}
    </ScrollView>
  );
}
