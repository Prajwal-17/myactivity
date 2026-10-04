import type { Task } from '../types';

export type HierarchyTarget =
  | { kind: 'task'; taskId: string; placement: 'before' | 'after' | 'inside' }
  | {
      kind: 'subtask';
      taskId: string;
      subtaskId: string;
      placement: 'before' | 'after' | 'before-parent' | 'after-parent';
    };

export type HierarchySource =
  | { kind: 'task'; taskId: string }
  | { kind: 'subtask'; taskId: string; subtaskId: string };

/** Moves between the one-level task and subtask model without losing children. */
export function moveTaskHierarchy(
  tasks: Task[],
  source: HierarchySource,
  target: HierarchyTarget,
  now = Date.now(),
): Task[] | null {
  const sourceParent = tasks.find((task) => task.id === source.taskId);
  const targetParent = tasks.find((task) => task.id === target.taskId);
  if (!sourceParent || !targetParent) return null;
  if (source.kind === 'task' && source.taskId === target.taskId) return null;
  if (
    source.kind === 'subtask' &&
    source.taskId === target.taskId &&
    target.kind === 'subtask' &&
    source.subtaskId === target.subtaskId
  )
    return null;
  if (
    source.kind === 'task' &&
    target.kind === 'subtask' &&
    source.taskId === target.taskId
  )
    return null;

  const child =
    source.kind === 'subtask'
      ? sourceParent.subtasks.find((item) => item.id === source.subtaskId)
      : null;
  if (source.kind === 'subtask' && !child) return null;
  if (
    target.kind === 'subtask' &&
    !targetParent.subtasks.some((item) => item.id === target.subtaskId)
  )
    return null;

  const working =
    source.kind === 'task'
      ? tasks.filter((task) => task.id !== source.taskId)
      : tasks.map((task) =>
          task.id === source.taskId
            ? {
                ...task,
                subtasks: task.subtasks.filter(
                  (item) => item.id !== source.subtaskId,
                ),
              }
            : task,
        );
  const parentIndex = working.findIndex((task) => task.id === target.taskId);
  if (parentIndex < 0) return null;
  const parent = working[parentIndex];
  const asChildren =
    source.kind === 'task'
      ? [
          {
            id: targetParent.subtasks.some(
              (item) => item.id === sourceParent.id,
            )
              ? crypto.randomUUID()
              : sourceParent.id,
            title: sourceParent.title,
            done: sourceParent.done,
            notes: sourceParent.notes,
            aiAgent: sourceParent.aiAgent,
            cancelledAt: sourceParent.cancelledAt,
            cancellationReason: sourceParent.cancellationReason,
            goalWeek: sourceParent.goalWeek,
            date: sourceParent.date,
            time: sourceParent.time,
            createdAt: sourceParent.createdAt,
            completedAt: sourceParent.completedAt,
          },
          ...sourceParent.subtasks,
        ]
      : [child!];
  const promote = () =>
    source.kind === 'task'
      ? sourceParent
      : ({
          id: working.some((task) => task.id === child!.id)
            ? crypto.randomUUID()
            : child!.id,
          title: child!.title,
          notes: child!.notes ?? '',
          aiAgent: child!.aiAgent,
          cancelledAt: child!.cancelledAt,
          cancellationReason: child!.cancellationReason,
          goalWeek: child!.goalWeek,
          projectId: targetParent.projectId,
          parentId: null,
          done: child!.done,
          date: child!.date ?? targetParent.date ?? null,
          time: child!.date
            ? (child!.time ?? null)
            : targetParent.date
              ? (targetParent.time ?? null)
              : null,
          createdAt: child!.createdAt ?? now,
          completedAt: child!.done ? (child!.completedAt ?? now) : null,
          position: 0,
          subtasks: [],
        } satisfies Task);

  if (
    target.placement === 'inside' ||
    (target.kind === 'subtask' &&
      (target.placement === 'before' || target.placement === 'after'))
  ) {
    const at =
      target.kind === 'task'
        ? parent.subtasks.length
        : parent.subtasks.findIndex((item) => item.id === target.subtaskId) +
          (target.placement === 'after' ? 1 : 0);
    if (parent.subtasks.length + asChildren.length > 100) return null;
    const nextChildren = [...parent.subtasks];
    nextChildren.splice(at, 0, ...asChildren);
    working[parentIndex] = { ...parent, subtasks: nextChildren };
    return working;
  }

  const after =
    target.placement === 'after' || target.placement === 'after-parent';
  working.splice(parentIndex + Number(after), 0, promote());
  return working;
}

export const subtaskDragId = (taskId: string, subtaskId: string) =>
  `subtask:${taskId}:${subtaskId}`;
