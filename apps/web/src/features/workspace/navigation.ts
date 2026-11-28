import { useLocation, useNavigate } from 'react-router';
import { useCallback } from 'react';

import { workspaceHref, workspaceView, type WorkspaceView } from './routes';

export function useWorkspaceNavigation() {
  const { pathname } = useLocation();
  const navigateTo = useNavigate();
  const navigate = useCallback(
    (view: WorkspaceView) => {
      void navigateTo(workspaceHref(view));
    },
    [navigateTo],
  );
  return { view: workspaceView(pathname), navigate };
}
