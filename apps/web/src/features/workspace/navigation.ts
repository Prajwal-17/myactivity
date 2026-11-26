import type { View } from '@myactivity/shared/domain';
import { useRouter, useRouterState } from '@tanstack/react-router';
import { useCallback } from 'react';

import { workspaceUrl, workspaceView } from './routes';
import { useWorkspaceSession } from './WorkspaceSession';

export function useWorkspaceNavigation() {
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  const router = useRouter();
  const { selectedDate, layout, upcomingLayout } = useWorkspaceSession();
  const navigate = useCallback(
    (view: View) =>
      void router.navigate({
        href: workspaceUrl(
          view,
          selectedDate,
          view === 'upcoming' ? upcomingLayout : layout,
        ),
      }),
    [router, selectedDate, upcomingLayout, layout],
  );
  return { view: workspaceView(pathname ?? '/week'), navigate };
}
