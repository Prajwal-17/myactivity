import type { View } from '@myactivity/shared/domain';

/** Only allow return destinations that are pages inside this app. */
export function signInDestination(next: string | null): string {
  if (!next || !next.startsWith('/') || next.startsWith('//')) return '/today';
  try {
    const url = new URL(next, 'https://myactivity.invalid');
    if (url.origin !== 'https://myactivity.invalid') return '/today';
    if (
      [
        '/calendar',
        '/today',
        '/week',
        '/inbox',
        '/someday',
        '/projects',
        '/account',
        '/notes',
      ].includes(url.pathname) ||
      /^\/notes\/[^/]+$/.test(url.pathname) ||
      /^\/projects\/[^/]+$/.test(url.pathname)
    )
      return (
        (url.pathname === '/someday' ? '/inbox' : url.pathname) +
        url.search +
        url.hash
      );
  } catch {
    // Invalid return destinations use the default planner page.
  }
  return '/today';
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

export function workspaceHref(view: View): string {
  if (view === 'inbox') return '/inbox';
  if (view === 'calendar') return '/calendar';
  return '/projects/' + encodeURIComponent(view.slice('project:'.length));
}

export function workspaceView(pathname: string): View {
  if (pathname === '/inbox' || pathname === '/someday') return 'inbox';
  if (pathname.startsWith('/projects/'))
    return `project:${decodeURIComponent(pathname.slice('/projects/'.length))}`;
  return 'calendar';
}
