import type { View } from '@myactivity/shared/domain';
import { useRouter, useRouterState } from '@tanstack/react-router';
import { useCallback } from 'react';

import { workspaceHref, workspaceView } from './routes';

export function useWorkspaceNavigation() {
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  const router = useRouter();
  const navigate = useCallback(
    (view: View) =>
      void router.navigate({
        href: workspaceHref(view),
      }),
    [router],
  );
  return { view: workspaceView(pathname ?? '/calendar'), navigate };
}
