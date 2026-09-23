'use client';

import { QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import App from '@/src/App';
import { Toaster } from '@/src/components/ui/sonner';
import { TooltipProvider } from '@/src/components/ui/tooltip';
import { queryClient } from '@/src/lib/query';

export default function Page() {
  return (
    <MotionConfig reducedMotion="user">
      <TooltipProvider>
        <QueryClientProvider client={queryClient}>
          <App />
        </QueryClientProvider>
      </TooltipProvider>
      <Toaster position="bottom-right" closeButton toastOptions={{ className: 'thread-toast' }} />
    </MotionConfig>
  );
}
