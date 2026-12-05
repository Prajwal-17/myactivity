import type { Href } from 'expo-router';
import {
  CalendarDays,
  CheckCheck,
  CircleDashed,
  ClipboardList,
  Folder,
  Inbox,
  Layers3,
  Sun,
  Trash2,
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
    icon: Sun,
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
    href: '/(tabs)/lists/inbox',
  },
  anytime: {
    title: 'Anytime',
    icon: Layers3,
    color: 'list-anytime',
    href: '/(tabs)/lists/anytime',
  },
  someday: {
    title: 'Someday',
    icon: CircleDashed,
    color: 'list-someday',
    href: '/(tabs)/lists/someday',
  },
  all: {
    title: 'All tasks',
    icon: ClipboardList,
    color: 'project-blue',
    href: '/(tabs)/lists/all',
  },
  projects: {
    title: 'All projects',
    icon: Folder,
    color: 'project-blue',
    href: '/(tabs)/projects',
  },
  logbook: {
    title: 'Logbook',
    icon: CheckCheck,
    color: 'project-blue',
    href: '/logbook',
  },
  trash: {
    title: 'Trash',
    icon: Trash2,
    color: 'muted-foreground',
    href: '/trash',
  },
} as const satisfies Record<
  DestinationKey,
  { title: string; icon: typeof Sun; color: DestinationColor; href: Href }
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
