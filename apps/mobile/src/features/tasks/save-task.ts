import type { Task, Workspace } from '@todo/domain';
import { moveTaskHierarchy } from '@todo/domain/task-hierarchy';
import { editTask, findTask } from './task-actions';

export function saveTask(previous: Workspace, task: Task): Workspace {
  const existing = findTask(previous, task.id);
  if (!existing) {
    if (!task.parentId)
      return { ...previous, tasks: [...previous.tasks, task] };
    const parent = previous.tasks.find((row) => row.id === task.parentId);
    if (!parent)
      throw new Error('The parent task is unavailable. Choose another task.');
    if (parent.subtasks.length >= 100)
      throw new Error('A task can contain up to 100 subtasks.');
    return {
      ...previous,
      tasks: previous.tasks.map((row) =>
        row.id === parent.id
          ? {
              ...row,
              subtasks: [
                ...row.subtasks,
                { ...task, projectId: parent.projectId },
              ],
            }
          : row,
      ),
    };
  }
  // Form snapshots must not overwrite a rank saved by Move up/down or a drag.
  task = { ...task, position: existing.position };
  let next = editTask(previous, task.id, task);
  if (existing.parentId !== task.parentId) {
    const source = existing.parentId
      ? {
          kind: 'subtask' as const,
          taskId: existing.parentId,
          subtaskId: task.id,
        }
      : { kind: 'task' as const, taskId: task.id };
    const target = task.parentId
      ? {
          kind: 'task' as const,
          taskId: task.parentId,
          placement: 'inside' as const,
        }
      : {
          kind: 'task' as const,
          taskId: existing.parentId!,
          placement: 'after' as const,
        };
    const tasks = moveTaskHierarchy(next.tasks, source, target);
    if (!tasks)
      throw new Error(
        'Could not move this task. Check the destination and subtask limit.',
      );
    next = editTask({ ...next, tasks }, task.id, task);
  }
  return next;
}
