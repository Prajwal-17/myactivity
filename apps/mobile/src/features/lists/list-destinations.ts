import type { Href } from 'expo-router';
import {
  Archive,
  CalendarDays,
  Folders,
  Inbox,
  Layers,
  ListTodo,
  SquareCheck,
  Star,
  Trash2,
  type SymbolProps,
} from '@/components/ui/filled-icons';
import type { useTheme } from '@/providers/ThemeProvider';

export const localTaskLists = ['inbox', 'anytime', 'someday', 'all'] as const;
export type LocalTaskList = (typeof localTaskLists)[number];
export type DestinationKey =
  | LocalTaskList
  | 'today'
  | 'upcoming'
  | 'projects'
  | 'logbook'
  | 'trash';
export type DestinationColor = keyof ReturnType<typeof useTheme>['colors'];

export const destinations = {
  today: {
    title: 'Today',
    icon: Star,
    color: 'list-today',
    href: '/(tabs)/today',
  },
  upcoming: {
    title: 'Upcoming',
    icon: CalendarDays,
    color: 'list-upcoming',
    href: '/(tabs)/upcoming',
  },
  inbox: {
    title: 'Inbox',
    icon: Inbox,
    color: 'list-inbox',
    href: '/(tabs)/inbox',
  },
  anytime: {
    title: 'Anytime',
    icon: Layers,
    color: 'list-anytime',
    href: '/(tabs)/lists/anytime',
  },
  someday: {
    title: 'Someday',
    icon: Archive,
    color: 'list-someday',
    href: '/(tabs)/lists/someday',
  },
  all: {
    title: 'All tasks',
    icon: ListTodo,
    color: 'list-all',
    href: '/(tabs)/lists/all',
  },
  projects: {
    title: 'All projects',
    icon: Folders,
    color: 'project-blue',
    href: '/projects',
  },
  logbook: {
    title: 'Logbook',
    icon: SquareCheck,
    color: 'success',
    href: '/logbook',
  },
  trash: {
    title: 'Trash',
    icon: Trash2,
    color: 'destructive-foreground',
    href: '/trash',
  },
} as const satisfies Record<
  DestinationKey,
  {
    title: string;
    icon: React.ComponentType<SymbolProps>;
    color: DestinationColor;
    href: Href;
  }
>;

export function isLocalTaskList(value: string): value is LocalTaskList {
  return localTaskLists.some((view) => view === value);
}

export function isDestination(key: string): key is DestinationKey {
  return Object.hasOwn(destinations, key);
}

export function projectDestination(id: string): Href {
  return { pathname: '/project/[id]', params: { id } };
}
