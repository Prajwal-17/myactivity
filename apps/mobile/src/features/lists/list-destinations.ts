import type { Href } from 'expo-router';
import {
  Archive,
  CalendarDays,
  Folder,
  Inbox,
  Layers,
  ListTodo,
  SquareCheck,
  Star,
  Trash2,
  type LucideIcon,
} from 'lucide-react-native';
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
    fillOpacity: 1,
    color: 'list-today',
    href: '/(tabs)/today',
  },
  upcoming: {
    title: 'Upcoming',
    icon: CalendarDays,
    fillOpacity: 0.18,
    color: 'list-upcoming',
    href: '/(tabs)/upcoming',
  },
  inbox: {
    title: 'Inbox',
    icon: Inbox,
    fillOpacity: 0.2,
    color: 'list-inbox',
    href: '/(tabs)/lists/inbox',
  },
  anytime: {
    title: 'Anytime',
    icon: Layers,
    fillOpacity: 0.17,
    color: 'list-anytime',
    href: '/(tabs)/lists/anytime',
  },
  someday: {
    title: 'Someday',
    icon: Archive,
    fillOpacity: 0.18,
    color: 'list-someday',
    href: '/(tabs)/lists/someday',
  },
  all: {
    title: 'All tasks',
    icon: ListTodo,
    fillOpacity: 0.16,
    color: 'project-blue',
    href: '/(tabs)/lists/all',
  },
  projects: {
    title: 'All projects',
    icon: Folder,
    fillOpacity: 0.14,
    color: 'project-blue',
    href: '/(tabs)/projects',
  },
  logbook: {
    title: 'Logbook',
    icon: SquareCheck,
    fillOpacity: 0.19,
    color: 'success',
    href: '/logbook',
  },
  trash: {
    title: 'Trash',
    icon: Trash2,
    fillOpacity: 0.16,
    color: 'destructive-foreground',
    href: '/trash',
  },
} as const satisfies Record<
  DestinationKey,
  {
    title: string;
    icon: LucideIcon;
    fillOpacity?: number;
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
