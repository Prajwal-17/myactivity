import { dayKey } from '@myactivity/shared/domain/dates';
import { useRouter, useRouterState } from '@tanstack/react-router';
import { parseCalendarSearch } from '@/src/features/calendar/view-state';
import { useStore } from '@/src/store';
import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from 'react';

type Layout = 'list' | 'board';

function hiddenProjectsKey(userId: string | null): string {
  // Per-account visibility filters (plans/02 §4: project toggles filter the
  // calendar views; state lives in localStorage per account).
  return `myactivity-hidden-projects:${userId ?? 'anonymous'}`;
}

function readHiddenProjects(userId: string | null): string[] {
  try {
    const raw = localStorage.getItem(hiddenProjectsKey(userId));
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string')
      : [];
  } catch {
    return [];
  }
}

function useSessionState() {
  const router = useRouter();
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  const search = useRouterState({
    select: (state) =>
      state.location.search as Record<string, string | undefined>,
  });
  const userId = useStore((state) => state.user?.id ?? null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    // The full shell opens expanded on wide screens (plans/02 §4); narrow
    // desktops start collapsed behind the hamburger.
    () => window.matchMedia('(max-width:1050px)').matches,
  );
  const [savedLayout, saveLayout] = useState<Layout>('list');
  const [savedDate, saveDate] = useState(dayKey);
  const isCalendar = pathname === '/calendar' || pathname === '/week';
  const isTaskPage =
    pathname === '/today' ||
    pathname === '/someday' ||
    pathname?.startsWith('/projects/');
  const urlLayout = search.layout === 'board' ? 'board' : 'list';
  const layout = isTaskPage ? urlLayout : savedLayout;

  // The calendar route owns its view/date in the URL (zod-validated with
  // defaults); other destinations keep their remembered date.
  const calendarSearch = parseCalendarSearch(search);
  const selectedDate = isCalendar ? calendarSearch.date : savedDate;

  // Remember URL selections for navigation to another destination. Adjusting
  // this provider's state during render avoids committing stale preferences.
  if (isCalendar && calendarSearch.date !== savedDate)
    saveDate(calendarSearch.date);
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
  const setLayout = useCallback(
    (next: Layout) => {
      saveLayout(next);
      updateUrl('layout', next);
    },
    [updateUrl],
  );
  const [hiddenState, setHiddenState] = useState(() => ({
    userId,
    ids: readHiddenProjects(userId),
  }));
  // Account switches re-read that account's saved filters during render so a
  // reload mid-session never shows another account's toggles.
  if (hiddenState.userId !== userId)
    setHiddenState({ userId, ids: readHiddenProjects(userId) });
  const hiddenProjects =
    hiddenState.userId === userId
      ? hiddenState.ids
      : readHiddenProjects(userId);
  const setProjectVisibility = useCallback(
    (projectId: string, visible: boolean) => {
      setHiddenState((previous) => {
        if (previous.userId !== userId)
          previous = { userId, ids: readHiddenProjects(userId) };
        const current = previous.ids;
        const next = visible
          ? current.filter((id) => id !== projectId)
          : current.includes(projectId)
            ? current
            : [...current, projectId];
        try {
          localStorage.setItem(hiddenProjectsKey(userId), JSON.stringify(next));
        } catch {
          // Filters stay session-only when storage is unavailable.
        }
        return { userId, ids: next };
      });
    },
    [userId],
  );
  const [hideCompleted, setHideCompleted] = useState(false);
  const [subtasksExpanded, setSubtasksExpanded] = useState(true);
  return {
    sidebarCollapsed,
    setSidebarCollapsed,
    layout,
    setLayout,
    selectedDate,
    setSelectedDate,
    calendarView: calendarSearch.view,
    hiddenProjects,
    setProjectVisibility,
    hideCompleted,
    setHideCompleted,
    subtasksExpanded,
    setSubtasksExpanded,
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
