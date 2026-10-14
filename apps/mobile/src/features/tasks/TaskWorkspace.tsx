import { useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { Columns2, Eye, EyeOff, List, Settings2 } from 'lucide-react-native';
import type { Task } from '@todo/domain';
import { WorkspaceScreen } from '@/components/WorkspaceScreen';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useWorkspace } from '@/providers/WorkspaceProvider';
import { useTheme } from '@/providers/ThemeProvider';
import { TaskList } from './TaskList';

export function TaskWorkspace({ projectId }: { projectId?: string }) {
  const workspace = useWorkspace();
  const router = useRouter();
  const { colors } = useTheme();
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
      topInset={!projectId}
      projectId={projectId}
      actions={
        <View className="flex-row items-center justify-end gap-2">
          <ViewOptions
            board={board}
            setBoard={setBoard}
            hideCompleted={hideCompleted}
            setHideCompleted={setHideCompleted}
          />
          {project && (
            <Button
              variant="ghost"
              size="icon"
              accessibilityLabel="Edit project"
              onPress={() =>
                router.push({
                  pathname: '/project/edit',
                  params: { id: project.id },
                })
              }
            >
              <Settings2 size={20} color={colors.foreground} />
            </Button>
          )}
        </View>
      }
    >
      {projectId && workspace.ready && !project ? (
        <Text className="px-5 py-8">
          This project is unavailable. Go back to Projects and refresh.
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
        <View className="absolute bottom-4 left-4 max-w-[70%] flex-row items-center rounded-xl bg-secondary pl-4">
          <Text className="text-sm">Task updated.</Text>
          <Button
            variant="link"
            disabled={!workspace.online}
            onPress={() => {
              undo();
              setUndo(null);
            }}
          >
            <Text>Undo</Text>
          </Button>
        </View>
      )}
    </WorkspaceScreen>
  );
}
export function ViewOptions({
  board,
  setBoard,
  hideCompleted,
  setHideCompleted,
}: {
  board: boolean;
  setBoard: (value: boolean) => void;
  hideCompleted: boolean;
  setHideCompleted: (value: boolean) => void;
}) {
  const { colors } = useTheme();
  return (
    <>
      <Button
        size="icon"
        variant="ghost"
        accessibilityLabel={board ? 'Switch to list' : 'Switch to board'}
        accessibilityState={{ selected: board }}
        onPress={() => setBoard(!board)}
      >
        {board ? (
          <List size={20} color={colors.foreground} />
        ) : (
          <Columns2 size={20} color={colors.foreground} />
        )}
      </Button>
      <Button
        size="icon"
        variant="ghost"
        accessibilityLabel={
          hideCompleted ? 'Show completed tasks' : 'Hide completed tasks'
        }
        accessibilityState={{ selected: hideCompleted }}
        onPress={() => setHideCompleted(!hideCompleted)}
      >
        {hideCompleted ? (
          <EyeOff size={20} color={colors.foreground} />
        ) : (
          <Eye size={20} color={colors.foreground} />
        )}
      </Button>
    </>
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
  const columnWidth = Math.min(360, width - 48);
  return (
    <ScrollView
      horizontal
      snapToInterval={columnWidth + 12}
      decelerationRate="fast"
      contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}
      showsHorizontalScrollIndicator={false}
    >
      {columns.map((column, index) => (
        <View
          key={index}
          style={{ width: columnWidth }}
          className="mb-4 rounded-xl bg-secondary px-1 pt-4"
        >
          <Text role="heading" className="px-3 pb-3 font-medium">
            {column.title}
          </Text>
          <TaskList tasks={column.tasks} onUndo={onUndo} />
        </View>
      ))}
    </ScrollView>
  );
}
