'use client';
import { WorkspaceSession } from '@/src/features/workspace/WorkspaceSession';
import { WorkspaceCommands } from '@/src/features/workspace/WorkspaceCommands';
import { useStore } from '@/src/store';

import { TaskScheduleProvider } from '@/src/components/TaskSchedule';

import { QueryClientProvider } from '@tanstack/react-query';

import { SessionLoading } from '@/src/components/SessionLoading';
import { AccountBoundary } from '@/src/features/workspace/AccountBoundary';
import { Toaster } from '@/src/components/ui/sonner';
import { TooltipProvider } from '@/src/components/ui/tooltip';
import { queryClient } from '@/src/lib/query';
import { ThemeProvider } from '@/src/lib/theme';
import { useEffect, useSyncExternalStore } from 'react';

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

export function AppProviders({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    void useStore.getState().boot();
  }, []);
  useEffect(() => {
    if (
      process.env.NODE_ENV !== 'production' ||
      !('serviceWorker' in navigator)
    )
      return;

    const hadController = Boolean(navigator.serviceWorker.controller);
    const reloadForUpdatedWorker = () => {
      if (hadController) window.location.reload();
    };
    navigator.serviceWorker.addEventListener(
      'controllerchange',
      reloadForUpdatedWorker,
    );

    void navigator.serviceWorker
      .register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then((registration) => registration.update())
      .catch(() => {
        // The app remains usable if service workers are unavailable.
      });

    return () => {
      navigator.serviceWorker.removeEventListener(
        'controllerchange',
        reloadForUpdatedWorker,
      );
    };
  }, []);

  const mounted = useSyncExternalStore(
    subscribe,
    clientSnapshot,
    serverSnapshot,
  );
  if (!mounted)
    return (
      <ThemeProvider>
        <SessionLoading />
      </ThemeProvider>
    );
  return (
    <ThemeProvider>
      <TooltipProvider>
        <QueryClientProvider client={queryClient}>
          <TaskScheduleProvider>
            <AccountBoundary>
              <WorkspaceSession>
                <WorkspaceCommands>{children}</WorkspaceCommands>
              </WorkspaceSession>
            </AccountBoundary>
          </TaskScheduleProvider>
        </QueryClientProvider>
      </TooltipProvider>
      <Toaster
        position="bottom-right"
        offset={{ right: 16, bottom: 16 }}
        mobileOffset={{
          bottom: 'calc(76px + env(safe-area-inset-bottom))',
          right: '12px',
        }}
        swipeDirections={['left', 'right']}
        closeButton
        toastOptions={{ className: 'font-sans text-[13px]' }}
      />
    </ThemeProvider>
  );
}
