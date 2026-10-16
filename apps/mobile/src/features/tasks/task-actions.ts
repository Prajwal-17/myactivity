import type { Task, TaskSubtask, Workspace } from '@myactivity/shared/domain';
import { completionTimestamp } from '@myactivity/shared/domain/completion';

export function editTask(
  workspace: Workspace,
  id: string,
  patch: Partial<Task>,
): Workspace {
  return {
    ...workspace,
    tasks: workspace.tasks.map((task) =>
      task.id === id
        ? { ...task, ...patch }
        : {
            ...task,
            subtasks: task.subtasks.map((child) =>
              child.id === id ? { ...child, ...patch } : child,
            ),
          },
    ),
  };
}
export function toggleTask(
  workspace: Workspace,
  task: Task | TaskSubtask,
): Workspace {
  return editTask(workspace, task.id, {
    done: !task.done,
    completedAt: completionTimestamp(
      !task.done,
      task.done,
      task.completedAt ?? null,
    ),
  });
}
export function removeTask(workspace: Workspace, id: string): Workspace {
  return {
    ...workspace,
    tasks: workspace.tasks
      .filter((task) => task.id !== id)
      .map((task) => ({
        ...task,
        subtasks: task.subtasks.filter((child) => child.id !== id),
      })),
  };
}
export function findTask(workspace: Workspace, id: string): Task | undefined {
  for (const task of workspace.tasks) {
    if (task.id === id) return task;
    const child = task.subtasks.find((item) => item.id === id);
    if (child)
      return {
        ...task,
        ...child,
        parentId: task.id,
        projectId: task.projectId,
        subtasks: [],
      };
  }
}
