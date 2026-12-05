import { useLocation, useSearchParams } from 'react-router';
import {
  taskListView,
  workspaceDate,
  workspaceView,
  type WorkspaceView,
} from './routes';
import { createContext, useContext, useState, type ReactNode } from 'react';

function useSessionState() {
  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => window.matchMedia('(max-width: 1100px)').matches,
  );
  const weekAnchor =
    taskListView(pathname) === 'upcoming'
      ? workspaceDate(searchParams.get('date'), '') || null
      : null;
  const [hideCompleted, setHideCompleted] = useState(false);
  const [subtasksExpanded, setSubtasksExpanded] = useState(false);
  const [capture, setCapture] = useState<{
    view: WorkspaceView;
    id: string;
    animate: boolean;
    fromButton: boolean;
  } | null>(null);
  const [lastPathname, setLastPathname] = useState(pathname);
  if (lastPathname !== pathname) {
    setLastPathname(pathname);
    const nextView = pathname.startsWith('/projects/')
      ? workspaceView(pathname)
      : taskListView(pathname);
    if (capture && capture.view !== nextView) setCapture(null);
  }

  return {
    sidebarCollapsed,
    setSidebarCollapsed,
    weekAnchor,
    hideCompleted,
    setHideCompleted,
    subtasksExpanded,
    setSubtasksExpanded,
    capture,
    setCapture,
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
