'use client';
import type { View } from '@myactivity/shared/domain';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback } from 'react';

import { workspaceUrl, workspaceView } from './routes';
import { useWorkspaceSession } from './WorkspaceSession';

export function useWorkspaceNavigation() {
  const pathname = usePathname();
  const router = useRouter();
  const { selectedDate, layout, upcomingLayout } = useWorkspaceSession();
  const navigate = useCallback(
    (view: View) =>
      router.push(
        workspaceUrl(
          view,
          selectedDate,
          view === 'upcoming' ? upcomingLayout : layout,
        ),
      ),
    [router, selectedDate, upcomingLayout, layout],
  );
  return { view: workspaceView(pathname ?? '/week'), navigate };
}
