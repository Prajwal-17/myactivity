import type { View } from '@myactivity/shared/domain';
import { useLocation, useNavigate } from 'react-router';
import { useCallback } from 'react';

import { workspaceUrl, workspaceView } from './routes';
import { useWorkspaceSession } from './WorkspaceSession';

export function useWorkspaceNavigation() {
  const { pathname } = useLocation();
  const navigateTo = useNavigate();
  const { selectedDate, layout, upcomingLayout } = useWorkspaceSession();
  const navigate = useCallback(
    (view: View) => {
      void navigateTo(
        workspaceUrl(
          view,
          selectedDate,
          view === 'upcoming' ? upcomingLayout : layout,
        ),
      );
    },
    [navigateTo, selectedDate, upcomingLayout, layout],
  );
  return { view: workspaceView(pathname), navigate };
}
