'use client';

import { dayKey } from '@/src/lib/dates';
import {
  createContext,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from 'react';

type Layout = 'list' | 'board';

function useSessionState() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  const [layout, setLayout] = useState<Layout>('list');
  const [selectedDate, setSelectedDate] = useState(dayKey);
  const [upcomingLayout, setUpcomingLayout] = useState<Layout>('list');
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
