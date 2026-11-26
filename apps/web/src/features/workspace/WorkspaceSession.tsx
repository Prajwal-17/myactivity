import { dayKey } from '@myactivity/shared/domain/dates';
import { useRouter, useRouterState } from '@tanstack/react-router';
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
  const router = useRouter();
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  const search = useRouterState({
    select: (state) =>
      state.location.search as Record<string, string | undefined>,
  });
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  const [savedLayout, saveLayout] = useState<Layout>('list');
  const [savedDate, saveDate] = useState(dayKey);
  const [savedUpcomingLayout, saveUpcomingLayout] = useState<Layout>('list');
  const isWeek = pathname === '/week';
  const isTaskPage =
    pathname === '/someday' || pathname?.startsWith('/projects/');
  const urlLayout = search.layout === 'board' ? 'board' : 'list';
  const selectedDate = isWeek
    ? workspaceDate(search.date ?? null, dayKey())
    : savedDate;
  const upcomingLayout = isWeek ? urlLayout : savedUpcomingLayout;
  const layout = isTaskPage ? urlLayout : savedLayout;

  // Remember URL selections for navigation to another destination. Adjusting
  // this provider's state during render avoids committing stale preferences.
  if (isWeek && selectedDate !== savedDate) saveDate(selectedDate);
  if (isWeek && upcomingLayout !== savedUpcomingLayout)
    saveUpcomingLayout(upcomingLayout);
  if (isTaskPage && layout !== savedLayout) saveLayout(layout);

  // The router owns the URL. UI-only selections stay instant and preserve
  // scroll/focus; the router re-renders consumers of the search params.
  const updateUrl = useCallback(
    (key: string, value: string) => {
      const url = new URL(window.location.href);
      url.searchParams.set(key, value);
      void router.navigate({
        href: url.pathname + url.search + url.hash,
        resetScroll: false,
      });
    },
    [router],
  );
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
