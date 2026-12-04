import type { Task } from '@myactivity/shared/domain';
import { useStore } from '@/src/store';

export async function removeSubtaskWithUndo(taskId: string, subtaskId: string) {
  const { tasks, updateTask } = useStore.getState();
  const task = tasks.find((item) => item.id === taskId);
  const index = task?.subtasks.findIndex((item) => item.id === subtaskId) ?? -1;
  if (!task || index < 0) return false;
  if (
    !(await updateTask(taskId, {
      subtasks: task.subtasks.filter((item) => item.id !== subtaskId),
    }))
  )
    return false;

  return true;
}

export function removeTaskWithUndo(task: Task) {
  return removeTasksWithUndo(new Set([task.id]));
}

export async function removeTasksWithUndo(ids: ReadonlySet<string>) {
  const { tasks, projects, commit } = useStore.getState();
  const removed = tasks.filter((task) => ids.has(task.id));
  if (
    !removed.length ||
    !(await commit({
      projects,
      tasks: tasks.filter((task) => !ids.has(task.id)),
    }))
  )
    return false;

  return true;
}
