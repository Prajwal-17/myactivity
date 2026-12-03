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

export function isUnassignedUndatedTask(
  task: Pick<Task, 'projectId' | 'date'>,
) {
  return !task.projectId && !task.date;
}

export const undatedTaskLists = ['anytime', 'someday', 'inbox'] as const;
export type UndatedTaskList = (typeof undatedTaskLists)[number];

export function undatedTaskList(
  task: Pick<Task, 'projectId' | 'undatedList'>,
): UndatedTaskList {
  return task.projectId ? 'anytime' : (task.undatedList ?? 'inbox');
}

export function moveToUndatedList(
  list: UndatedTaskList,
  projectId: string | null,
) {
  return {
    projectId: list === 'anytime' ? projectId : null,
    undatedList: list === 'inbox' ? null : list,
    date: null,
    time: null,
    completedAt: null,
    done: false,
  };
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
    case 'anytime':
    case 'someday':
      return !task.date && !task.done && undatedTaskList(task) === view;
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
