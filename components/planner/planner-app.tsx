'use client';
import { authClient } from '@/lib/auth-client';
import {
  clearOffline,
  readOffline,
  rememberOwner,
  syncOffline,
  watchOffline,
} from '@/lib/offline';
import { cn } from '@/lib/utils';
import { LoaderCircle } from 'lucide-react';
import { MotionConfig } from 'motion/react';
import { useEffect, useState } from 'react';
import { Toaster, toast } from 'sonner';

import { Planner } from './planner';
import { SignIn } from './sign-in';
export function PlannerApp() {
  const { data: session, isPending, refetch } = authClient.useSession();
  const [cachedEmail, setCachedEmail] = useState('');
  const [storageReady, setStorageReady] = useState(false);
  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        if (session) await rememberOwner(session.user.email);
        const stored = await readOffline();
        if (alive) {
          setCachedEmail(stored.email);
          setStorageReady(true);
        }
        if (session) void syncOffline();
      } catch (error) {
        if (alive) {
          setStorageReady(true);
          toast.error(
            error instanceof Error
              ? error.message
              : 'Browser storage is unavailable.',
          );
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, [session]);
  useEffect(
    () =>
      watchOffline(() => {
        void readOffline().then((stored) => setCachedEmail(stored.email));
      }),
    [],
  );
  if (!storageReady || (isPending && !cachedEmail))
    return (
      <main
        className={cn(
          'loading-screen min-h-dvh grid place-items-center text-muted-foreground',
        )}
        aria-label="Opening your planner"
      >
        <LoaderCircle className={cn('spin animate-spin')} size={22} />
      </main>
    );
  return (
    <MotionConfig reducedMotion="user">
      {cachedEmail ? (
        <Planner
          email={cachedEmail}
          signOut={async () => {
            try {
              if (!navigator.onLine)
                throw new Error('Reconnect before signing out.');
              const stored = await readOffline();
              if (stored.jobs.length)
                throw new Error(
                  'Your offline changes need to sync before signing out.',
                );
              const result = await authClient.signOut();
              if (result.error)
                throw new Error(result.error.message || 'Could not sign out.');
              await clearOffline();
              setCachedEmail('');
              void refetch();
            } catch (error) {
              toast.error(
                error instanceof Error ? error.message : 'Could not sign out.',
              );
            }
          }}
        />
      ) : (
        <SignIn />
      )}
      <Toaster
        theme="dark"
        position="bottom-right"
        visibleToasts={1}
        offset={24}
        mobileOffset={{
          left: 16,
          right: 16,
          bottom: 'max(16px, env(safe-area-inset-bottom))',
        }}
        toastOptions={{ className: 'planner-toast', duration: 5000 }}
      />
    </MotionConfig>
  );
}
