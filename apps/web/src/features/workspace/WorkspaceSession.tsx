import { dayKey, shiftDay } from '@myactivity/shared/domain/dates';
import { useRouter, useRouterState } from '@tanstack/react-router';
import {
  parseCalendarSearch,
  parseWeekSearch,
} from '@/src/features/calendar/view-state';
import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from 'react';

function useSessionState() {
  const router = useRouter();
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  const search = useRouterState({
    select: (state) =>
      state.location.search as Record<string, string | undefined>,
  });
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    // The full shell opens expanded on wide screens (plans/02 §4); narrow
    // desktops start collapsed behind the hamburger.
    () => window.matchMedia('(max-width:1050px)').matches,
  );
  const [savedDate, saveDate] = useState(dayKey);
  const isCalendar = pathname === '/calendar' || pathname === '/week';
  // The calendar route owns its view/date in the URL (zod-validated with
  // defaults); other destinations keep their remembered date.
  const calendarSearch = parseCalendarSearch(search);
  const selectedDate =
    pathname === '/week'
      ? (parseWeekSearch(search).date ?? shiftDay(dayKey(), 1))
      : isCalendar
        ? calendarSearch.date
        : savedDate;

  // Remember URL selections for navigation to another destination. Adjusting
  // this provider's state during render avoids committing stale preferences.
  if (isCalendar && calendarSearch.date !== savedDate)
    saveDate(calendarSearch.date);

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
  const [hideCompleted, setHideCompleted] = useState(false);
  const [subtasksExpanded, setSubtasksExpanded] = useState(true);
  return {
    sidebarCollapsed,
    setSidebarCollapsed,
    selectedDate,
    setSelectedDate,
    calendarView: calendarSearch.view,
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
