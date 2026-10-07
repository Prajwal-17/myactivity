'use client';
import type { View } from '@/src/types';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback } from 'react';

import { workspaceHref, workspaceView } from './routes';

export function useWorkspaceNavigation() {
  const pathname = usePathname();
  const router = useRouter();
  const navigate = useCallback(
    (view: View) => router.push(workspaceHref(view)),
    [router],
  );
  return { view: workspaceView(pathname ?? '/week'), navigate };
}
