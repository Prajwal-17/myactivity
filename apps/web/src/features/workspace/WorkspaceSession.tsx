'use client';

import { dayKey } from '@myactivity/shared/domain/dates';
import { usePathname, useSearchParams } from 'next/navigation';
import { workspaceDate } from './routes';
import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from 'react';

type Layout = 'list' | 'board';

function useSessionState() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  const [savedLayout, saveLayout] = useState<Layout>('list');
  const [savedDate, saveDate] = useState(dayKey);
  const [savedUpcomingLayout, saveUpcomingLayout] = useState<Layout>('list');
  const isWeek = pathname === '/week';
  const isTaskPage =
    pathname === '/someday' || pathname?.startsWith('/projects/');
  const urlLayout = searchParams.get('layout') === 'board' ? 'board' : 'list';
  const selectedDate = isWeek
    ? workspaceDate(searchParams.get('date'), dayKey())
    : savedDate;
  const upcomingLayout = isWeek ? urlLayout : savedUpcomingLayout;
  const layout = isTaskPage ? urlLayout : savedLayout;

  // Remember URL selections for navigation to another destination. Adjusting
  // this provider's state during render avoids committing stale preferences.
  if (isWeek && selectedDate !== savedDate) saveDate(selectedDate);
  if (isWeek && upcomingLayout !== savedUpcomingLayout)
    saveUpcomingLayout(upcomingLayout);
  if (isTaskPage && layout !== savedLayout) saveLayout(layout);

  // App Router observes native history changes. UI-only selections stay instant,
  // preserve scroll/focus, and do not fetch another server component payload.
  const updateUrl = useCallback((key: string, value: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set(key, value);
    if (url.href !== window.location.href)
      window.history.pushState(null, '', url.pathname + url.search + url.hash);
  }, []);
  const setSelectedDate = useCallback(
    (date: string) => {
      saveDate(date);
      updateUrl('date', date);
    },
    [updateUrl],
  );
  const setUpcomingLayout = useCallback(
    (next: Layout) => {
      saveUpcomingLayout(next);
      updateUrl('layout', next);
    },
    [updateUrl],
  );
  const setLayout = useCallback(
    (next: Layout) => {
      saveLayout(next);
      updateUrl('layout', next);
    },
    [updateUrl],
  );
  const [hideCompleted, setHideCompleted] = useState(false);
  const [subtasksExpanded, setSubtasksExpanded] = useState(true);
  const weekScrollPositions = useRef<
    Partial<Record<Layout, { top: number; left: number }>>
  >({});
  return {
    sidebarCollapsed,
    setSidebarCollapsed,
    layout,
    setLayout,
    selectedDate,
    setSelectedDate,
    upcomingLayout,
    setUpcomingLayout,
    hideCompleted,
    setHideCompleted,
    subtasksExpanded,
    setSubtasksExpanded,
    weekScrollPositions,
  };
}

const SessionContext = createContext<ReturnType<typeof useSessionState> | null>(
  null,
);

export function WorkspaceSession({ children }: { children: ReactNode }) {
  const state = useSessionState();
  return (
    <SessionContext.Provider value={state}>{children}</SessionContext.Provider>
  );
}

export function useWorkspaceSession() {
  const state = useContext(SessionContext);
  if (!state) throw new Error('WorkspaceSession is required');
  return state;
}
