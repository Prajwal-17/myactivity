import {
  Archive,
  CalendarBlank,
  Inbox,
  Layers,
  ListTodo,
  SquareCheck,
  Star,
  Trash2,
} from '@/src/components/ui/icons';
import type { Task } from '@myactivity/shared/domain';
import {
  matchesTaskList as matchesSharedTaskList,
  type TaskListView as SharedTaskListView,
  type UndatedTaskList,
} from '@myactivity/shared/domain/task-lists';
import type { TaskListView } from './routes';

export const taskListGroups = [
  ['capture'],
  ['today', 'upcoming', 'anytime', 'inbox'],
  ['all', 'logbook', 'trash'],
] as const satisfies readonly (readonly TaskListView[])[];

// Keep Lucide's silhouettes and use the surrounding surface for interior marks.
export const taskLists = {
  capture: {
    label: 'Inbox',
    icon: Inbox,
    tone: 'text-(--task-list-inbox-icon)',
    fill: '[&_path]:fill-current/25',
  },
  today: {
    label: 'Today',
    icon: Star,
    tone: 'text-(--task-list-today-icon)',
    fill: 'fill-current',
  },
  upcoming: {
    label: 'Upcoming',
    icon: CalendarBlank,
    tone: 'text-(--task-list-upcoming-icon)',
    fill: '[&_rect]:fill-current [&_path:last-child]:stroke-(--task-list-icon-cutout)',
  },
  anytime: {
    label: 'Anytime',
    icon: Layers,
    tone: 'text-(--task-list-anytime-icon)',
    fill: '[&_path:first-child]:fill-current',
  },
  inbox: {
    label: 'Someday',
    icon: Archive,
    tone: 'text-(--task-list-someday-icon)',
    fill: '[&_rect]:fill-current [&_path:first-of-type]:fill-current [&_path:last-child]:stroke-(--task-list-icon-cutout)',
  },
  all: {
    label: 'All tasks',
    icon: ListTodo,
    tone: 'text-(--task-list-all-tasks-icon)',
    fill: '[&_rect]:fill-current',
  },
  logbook: {
    label: 'Logbook',
    icon: SquareCheck,
    tone: 'text-success',
    fill: '[&_rect]:fill-current [&_path]:stroke-(--task-list-icon-cutout)',
  },
  trash: {
    label: 'Trash',
    icon: Trash2,
    tone: 'text-destructive-foreground',
    fill: '[&_path:nth-child(3)]:fill-current/70 [&_path:nth-child(-n+2)]:stroke-(--task-list-icon-cutout)',
  },
} as const;

export const undatedListOptions = {
  inbox: taskLists.capture,
  anytime: taskLists.anytime,
  someday: taskLists.inbox,
} satisfies Record<UndatedTaskList, (typeof taskLists)[TaskListView]>;

export function matchesTaskList(
  task: Task,
  view: TaskListView,
  today: string,
  startDate: string,
  endDate?: string,
): boolean {
  const list: SharedTaskListView =
    view === 'capture' ? 'inbox' : view === 'inbox' ? 'someday' : view;
  return matchesSharedTaskList(task, list, today, startDate, endDate);
}
