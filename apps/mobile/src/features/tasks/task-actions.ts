import type { Task, TaskSubtask, Workspace } from '@myactivity/shared/domain';
import { completionTimestamp } from '@myactivity/shared/domain/completion';
import { reorderVisibleTasks } from '@myactivity/shared/domain/task-order';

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

/** Move by stable IDs, leaving filtered rows in their existing relative order. */
export function reorderTaskRows(
  tasks: Task[],
  visibleIds: string[],
  activeId: string,
  overId: string,
  grouping: 'project' | 'date' | null,
): Task[] {
  const over = tasks.find((task) => task.id === overId);
  if (
    activeId === overId ||
    !tasks.some((task) => task.id === activeId) ||
    !over ||
    !visibleIds.includes(activeId) ||
    !visibleIds.includes(overId)
  )
    return tasks;
  return reorderVisibleTasks(tasks, visibleIds, activeId, overId).map((task) =>
    task.id !== activeId
      ? task
      : {
          ...task,
          ...(grouping === 'project'
            ? { projectId: over.projectId, headingId: null, undatedList: null }
            : {}),
          ...(grouping === 'date'
            ? { date: over.date, time: over.date ? task.time : null }
            : {}),
        },
  );
}
