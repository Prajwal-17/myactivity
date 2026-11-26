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
  const { layout } = useWorkspaceSession();
  const navigate = useCallback(
    (view: View) =>
      void router.navigate({
        href: workspaceUrl(view, layout),
      }),
    [router, layout],
  );
  return { view: workspaceView(pathname ?? '/calendar'), navigate };
}
