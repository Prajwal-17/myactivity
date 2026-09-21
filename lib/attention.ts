import { dateKey, type Task } from './tasks';

export function isWorkDay(task: Task, now: Date) {
  return Boolean(task.assignedDate && task.assignedDate <= dateKey(now));
}
export function attentionBucket(
  task: Task,
  now: Date,
): 'current' | 'later' | 'settled' {
  if (task.completedAt) return 'settled';
  // Explicit snoozing defers attention; work days are not deadlines.
  if (task.snoozedUntil)
    return Date.parse(task.snoozedUntil) > now.getTime() ? 'later' : 'current';
  if (isWorkDay(task, now)) return 'current';
  return task.attention === 'parked' ? 'later' : 'current';
}

export function currentRows(tasks: Task[], now: Date) {
  const byId = new Map(tasks.map((task) => [task.id, task]));
  return tasks.filter((task) => {
    if (!task.parentId) return attentionBucket(task, now) === 'current';
    const parent = byId.get(task.parentId);
    return (
      !task.completedAt &&
      isWorkDay(task, now) &&
      parent &&
      attentionBucket(parent, now) === 'later'
    );
  });
}
