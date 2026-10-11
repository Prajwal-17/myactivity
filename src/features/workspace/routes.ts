import type { View } from '@/src/types';

export function workspaceHref(view: View): string {
  if (view === 'calendar') return '/calendar';
  if (view === 'curiosity') return '/curiosity';
  if (view === 'inbox') return '/someday';
  if (view === 'upcoming') return '/week';
  return '/projects/' + encodeURIComponent(view.slice('project:'.length));
}

export function workspaceView(pathname: string): View {
  if (pathname === '/calendar') return 'calendar';
  if (pathname === '/curiosity') return 'curiosity';
  if (pathname === '/someday') return 'inbox';
  if (pathname.startsWith('/projects/'))
    return `project:${decodeURIComponent(pathname.slice('/projects/'.length))}`;
  return 'upcoming';
}
