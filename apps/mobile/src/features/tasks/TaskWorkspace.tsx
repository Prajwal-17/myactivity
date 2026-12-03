import { useState } from 'react';
import { useRouter } from 'expo-router';
import { isUnassignedUndatedTask } from '@myactivity/shared/domain/task-lists';
import { WorkspaceScreen } from '@/components/WorkspaceScreen';
import { Text } from '@/components/ui/text';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { TaskList } from './TaskList';
import { TaskBoard } from './TaskBoard';
import { ViewOptions } from './ViewOptions';
import { UndoFeedback } from './UndoFeedback';

export function TaskWorkspace({ projectId }: { projectId?: string }) {
  const workspace = useWorkspace();
  const router = useRouter();
  const project = workspace.projects.find(
    (project) => project.id === projectId,
  );
  const [board, setBoard] = useState(false);
  const [hideCompleted, setHideCompleted] = useState(false);
  const [undo, setUndo] = useState<(() => void) | null>(null);
  const tasks = workspace.tasks.filter((task) =>
    projectId ? task.projectId === projectId : isUnassignedUndatedTask(task),
  );
  return (
    <WorkspaceScreen
      title={projectId ? (project?.name ?? 'Project') : 'Someday'}
      projectId={projectId}
      capture={!projectId || (!!project && !project.archived)}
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
          extraActions={
            project ? [{ id: 'edit', title: 'Edit project', icon: 'edit' }] : []
          }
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
    </WorkspaceScreen>
  );
}
