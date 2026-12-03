import type { View } from '@myactivity/shared/domain';

export const newProjectPath = '/new-project';
export const archivedProjectsPath = '/archived-projects';

export const taskListPaths = {
  capture: '/inbox',
  today: '/today',
  upcoming: '/week',
  anytime: '/anytime',
  inbox: '/someday',
  all: '/all-tasks',
  logbook: '/logbook',
  trash: '/trash',
} as const;

const defaultWorkspaceView = 'today';
export const defaultWorkspacePath = taskListPaths[defaultWorkspaceView];

export type TaskListView = keyof typeof taskListPaths;
export type WorkspaceView =
  | View
  | TaskListView
  | 'archived-projects'
  | 'new-project';

export function isTaskListView(view: WorkspaceView): view is TaskListView {
  return Object.hasOwn(taskListPaths, view);
}

export function taskListView(pathname: string): TaskListView | undefined {
  return (Object.keys(taskListPaths) as TaskListView[]).find(
    (view) => taskListPaths[view] === pathname,
  );
}

/** Only allow return destinations that are pages inside this app. */
export function signInDestination(next: string | null): string {
  if (!next || !next.startsWith('/') || next.startsWith('//'))
    return defaultWorkspacePath;
  try {
    const url = new URL(next, 'https://myactivity.invalid');
    if (url.origin !== 'https://myactivity.invalid')
      return defaultWorkspacePath;
    if (
      taskListView(url.pathname) ||
      ['/projects', '/account', newProjectPath, archivedProjectsPath].includes(
        url.pathname,
      ) ||
      /^\/projects\/[^/]+$/.test(url.pathname)
    )
      return url.pathname + url.search;
  } catch {
    // Invalid return destinations use the default workspace page.
  }
  return defaultWorkspacePath;
}

export function signInHref(pathname: string, search = ''): string {
  if (pathname === '/' || pathname === '/sign-in') return '/sign-in';
  return (
    '/sign-in?next=' + encodeURIComponent(signInDestination(pathname + search))
  );
}

export function workspaceDate(value: string | null, fallback: string): string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return fallback;
  const date = new Date(value + 'T12:00:00Z');
  return Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
    ? value
    : fallback;
}

export function workspaceUrl(view: WorkspaceView, date: string): string {
  const params = new URLSearchParams();
  if (view === 'upcoming') params.set('date', date);
  const search = params.toString();
  return workspaceHref(view) + (search ? '?' + search : '');
}

export function workspaceHref(view: WorkspaceView): string {
  if (isTaskListView(view)) return taskListPaths[view];
  if (view === 'archived-projects') return archivedProjectsPath;
  if (view === 'new-project') return newProjectPath;
  return '/projects/' + encodeURIComponent(view.slice('project:'.length));
}

export function workspaceView(pathname: string): WorkspaceView {
  if (pathname === archivedProjectsPath) return 'archived-projects';
  if (pathname === newProjectPath) return 'new-project';
  if (pathname.startsWith('/projects/'))
    return `project:${decodeURIComponent(pathname.slice('/projects/'.length))}`;
  return taskListView(pathname) ?? defaultWorkspaceView;
}
