import { dayKey, shiftDay, weekStart } from '@myactivity/shared/domain/dates';
import type { Task } from './types';

export const taskListViews = [
  'inbox',
  'today',
  'upcoming',
  'anytime',
  'someday',
  'all',
  'logbook',
  'trash',
] as const;

export type TaskListView = (typeof taskListViews)[number];

export function isSomedayTask(task: Pick<Task, 'projectId' | 'date'>) {
  return !task.projectId && !task.date;
}

export function upcomingRange(today: string, anchor?: string | null) {
  const start = anchor ? weekStart(anchor) : shiftDay(today, 1);
  return { start, end: anchor ? shiftDay(start, 6) : undefined };
}

export function matchesTaskList(
  task: Task,
  view: TaskListView,
  today: string,
  start: string,
  end?: string,
): boolean {
  switch (view) {
    case 'inbox':
      return !task.projectId && !task.date && !task.done;
    case 'today':
      return (
        task.date === today ||
        (task.date !== null &&
          task.date < today &&
          (!task.done ||
            (task.completedAt !== null &&
              dayKey(new Date(task.completedAt)) === today)))
      );
    case 'upcoming':
      return (
        task.date !== null && task.date >= start && (!end || task.date <= end)
      );
    case 'anytime':
      return !task.date && !task.done;
    case 'someday':
      return isSomedayTask(task);
    case 'all':
      return true;
    case 'logbook':
      return task.done;
    case 'trash':
      return false; // Trash is loaded separately from active tasks.
  }
}

export function orderTaskList(tasks: Task[], view: TaskListView) {
  if (view === 'logbook')
    tasks.sort((a, b) => (b.completedAt ?? 0) - (a.completedAt ?? 0));
  if (view === 'today')
    tasks.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
  if (view === 'upcoming')
    tasks.sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''));
}
