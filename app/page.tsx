'use client';

import { QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import App from '@/src/App';
import { Toaster } from '@/src/components/ui/sonner';
import { TooltipProvider } from '@/src/components/ui/tooltip';
import { queryClient } from '@/src/lib/query';
import { useEffect, useState } from 'react';

export default function Page() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return <div className="loading-page min-h-dvh bg-background" />;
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
