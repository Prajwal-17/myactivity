import {
  MAX_SUBTASKS,
  MAX_TASK_TITLE_LENGTH,
} from '@myactivity/shared/domain/constants';
import type { Task, Workspace } from '@myactivity/shared/domain';
import { moveTaskHierarchy } from '@myactivity/shared/domain/task-hierarchy';
import { editTask, findTask } from './task-actions';

// Keep stable draft IDs across failures so retrying saves the same children.
export function prepareDraftSubtasks(
  children: Task['subtasks'],
  parentId: string,
  projectId: string | null,
): Task['subtasks'] {
  const populated = children.filter((child) => child.title.trim());
  if (populated.length > MAX_SUBTASKS)
    throw new Error(`A task can contain up to ${MAX_SUBTASKS} subtasks.`);
  return populated.map((child, position) => {
    const title = child.title.trim();
    if (title.length > MAX_TASK_TITLE_LENGTH)
      throw new Error(
        `Subtask titles may contain up to ${MAX_TASK_TITLE_LENGTH} characters.`,
      );
    return { ...child, title, parentId, projectId, position };
  });
}

export function saveTask(previous: Workspace, task: Task): Workspace {
  const existing = findTask(previous, task.id);
  if (!existing) {
    if (!task.parentId)
      return { ...previous, tasks: [...previous.tasks, task] };
    const parent = previous.tasks.find((row) => row.id === task.parentId);
    if (!parent)
      throw new Error('The parent task is unavailable. Choose another task.');
    if (parent.subtasks.length >= MAX_SUBTASKS)
      throw new Error(`A task can contain up to ${MAX_SUBTASKS} subtasks.`);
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

/** Merge only edited fields into the latest durable snapshot. A missing task is
 * an error, never an invitation to recreate a concurrently deleted record. */
export function applyTaskEdit(
  previous: Workspace,
  id: string,
  patch: Partial<
    Omit<
      import('@myactivity/shared/domain').TaskResource,
      'id' | 'createdAt' | 'updatedAt' | 'position'
    >
  >,
): Workspace {
  const latest = findTask(previous, id);
  if (!latest) throw new Error('This task is no longer available.');
  const completedAt =
    patch.completedAt === undefined
      ? latest.completedAt
      : patch.completedAt
        ? Date.parse(patch.completedAt)
        : null;
  return saveTask(previous, {
    ...latest,
    ...patch,
    completedAt,
    done: patch.completedAt === undefined ? latest.done : !!patch.completedAt,
  });
}
