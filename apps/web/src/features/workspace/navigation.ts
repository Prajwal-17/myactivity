import { useLocation, useNavigate } from 'react-router';
import { useCallback } from 'react';

import {
  newProjectPath,
  workspaceHref,
  workspaceView,
  type WorkspaceView,
} from './routes';

export function useWorkspaceNavigation() {
  const { pathname } = useLocation();
  const navigateTo = useNavigate();
  const navigate = useCallback(
    (view: WorkspaceView) => {
      void navigateTo(workspaceHref(view));
    },
    [navigateTo],
  );
  const startProject = useCallback(() => {
    if (pathname !== newProjectPath)
      void navigateTo(newProjectPath, { state: { fromWorkspace: true } });
  }, [navigateTo, pathname]);
  return { view: workspaceView(pathname), navigate, startProject };
}
