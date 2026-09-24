'use client';

import { QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import TodoApp from '../TodoApp';
import { AppLoading } from '@/src/components/AppLoading';
import { Toaster } from '@/src/components/ui/sonner';
import { TooltipProvider } from '@/src/components/ui/tooltip';
import { queryClient } from '@/src/lib/query';
import { useEffect, useSyncExternalStore } from 'react';

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

export default function Page() {
  useEffect(() => {
    if (
      process.env.NODE_ENV !== 'production' ||
      !('serviceWorker' in navigator)
    )
      return;
    void navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .catch(() => {
        // The app remains usable if service workers are unavailable.
      });
  }, []);

  const mounted = useSyncExternalStore(
    subscribe,
    clientSnapshot,
    serverSnapshot,
  );
  if (!mounted) return <AppLoading />;
  return (
    <MotionConfig
      reducedMotion="user"
      transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
    >
      <TooltipProvider>
        <QueryClientProvider client={queryClient}>
          <TodoApp />
        </QueryClientProvider>
      </TooltipProvider>
      <Toaster
        position="bottom-right"
        closeButton
        toastOptions={{ className: 'todo-toast' }}
      />
    </MotionConfig>
  );
}
