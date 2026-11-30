import type { Task } from '@myactivity/shared/domain';
import { toast } from 'sonner';
import { useStore } from '@/src/store';

type Subtask = Task['subtasks'][number];

export function restoreSubtask(items: Subtask[], item: Subtask, index: number) {
  if (items.some((entry) => entry.id === item.id)) return items;
  return [...items.slice(0, index), item, ...items.slice(index)];
}

export async function removeSubtaskWithUndo(
  taskId: string,
  subtaskId: string,
  onRestore?: () => void,
) {
  const { tasks, user, updateTask } = useStore.getState();
  const task = tasks.find((item) => item.id === taskId);
  const index = task?.subtasks.findIndex((item) => item.id === subtaskId) ?? -1;
  if (!task || index < 0) return false;
  const subtask = task.subtasks[index];
  if (
    !(await updateTask(taskId, {
      subtasks: task.subtasks.filter((item) => item.id !== subtaskId),
    }))
  )
    return false;
  toast('Subtask deleted', {
    action: {
      label: 'Undo',
      onClick: async () => {
        const current = useStore.getState();
        const parent = current.tasks.find((item) => item.id === taskId);
        if (current.user?.id !== user?.id || !parent) return;
        const subtasks = restoreSubtask(parent.subtasks, subtask, index);
        if (
          subtasks === parent.subtasks ||
          (await current.commit(
            {
              projects: current.projects,
              tasks: current.tasks.map((item) =>
                item.id === taskId ? { ...parent, subtasks } : item,
              ),
            },
            undefined,
            subtaskId,
          ))
        )
          onRestore?.();
      },
    },
  });
  return true;
}

export async function removeTaskWithUndo(task: Task) {
  const { user, removeTask } = useStore.getState();
  if (!(await removeTask(task.id))) return;
  toast('Task deleted', {
    action: {
      label: 'Undo',
      onClick: () => {
        const current = useStore.getState();
        const { projects, tasks, commit } = current;
        if (
          current.user?.id !== user?.id ||
          tasks.some((item) => item.id === task.id)
        )
          return;
        const projectId = projects.some(
          (project) => project.id === task.projectId,
        )
          ? task.projectId
          : null;
        void commit(
          { projects, tasks: [...tasks, { ...task, projectId }] },
          undefined,
          task.id,
        );
      },
    },
  });
}
