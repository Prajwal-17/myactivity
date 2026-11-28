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
    tone: 'text-(--ui-info-icon)',
    fill: '[&_path]:fill-current/25',
  },
  today: {
    label: 'Today',
    icon: Star,
    tone: 'text-(--ui-today-icon)',
    fill: 'fill-current',
  },
  upcoming: {
    label: 'Upcoming',
    icon: CalendarBlank,
    tone: 'text-(--ui-week-icon)',
    fill: '[&_rect]:fill-current [&_path:last-child]:stroke-(--task-list-icon-cutout)',
  },
  anytime: {
    label: 'Anytime',
    icon: Layers,
    tone: 'text-project-violet',
    fill: '[&_path:first-child]:fill-current',
  },
  inbox: {
    label: 'Someday',
    icon: Archive,
    tone: 'text-project-orange',
    fill: '[&_rect]:fill-current [&_path:first-of-type]:fill-current [&_path:last-child]:stroke-(--task-list-icon-cutout)',
  },
  all: {
    label: 'All tasks',
    icon: ListTodo,
    tone: 'text-project-blue',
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
