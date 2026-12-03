import { WorkspaceSession } from '@/src/features/workspace/WorkspaceSession';
import { WorkspaceCommands } from '@/src/features/workspace/WorkspaceCommands';
import { startWorkspaceEvents, useStore } from '@/src/store';

import { TaskScheduleProvider } from '@/src/components/TaskSchedule';

import { QueryClientProvider } from '@tanstack/react-query';

import { AccountBoundary } from '@/src/features/workspace/AccountBoundary';
import { Toaster } from '@/src/components/ui/sonner';
import { TooltipProvider } from '@/src/components/ui/tooltip';
import { queryClient } from '@/src/lib/query';
import { ThemeProvider } from '@/src/lib/theme';
import { useEffect } from 'react';

export function AppProviders({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const stop = startWorkspaceEvents();
    void useStore.getState().boot();
    return stop;
  }, []);
  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;

    void navigator.serviceWorker
      .register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then((registration) => registration.update())
      .catch(() => {
        // The app remains usable if service workers are unavailable.
      });
  }, []);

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
