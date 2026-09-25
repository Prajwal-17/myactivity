'use client';
import { useEffect, useState } from 'react';
import { authClient } from '@/lib/auth-client';
import {
  materialize,
  readOffline,
  retryOffline,
  syncOffline,
  watchOffline,
  type OfflineState,
} from '@/lib/offline';

export function OfflineStatus() {
  const [state, setState] = useState<OfflineState>();
  const [online, setOnline] = useState(true);
  const [problem, setProblem] = useState('');
  useEffect(() => {
    let alive = true;
    const refresh = () => {
      void readOffline()
        .then((s) => {
          if (alive) setState(s);
        })
        .catch(() => {
          if (alive)
            setProblem(
              'Browser storage is unavailable. Enable site storage to keep offline edits.',
            );
        });
    };
    const resume = () => {
      setOnline(navigator.onLine);
      void syncOffline().catch(() => {});
      refresh();
    };
    const unwatch = watchOffline(refresh);
    window.addEventListener('online', resume);
    window.addEventListener('offline', resume);
    window.addEventListener('focus', resume);
    const timer = setInterval(resume, 30000);
    resume();
    return () => {
      alive = false;
      unwatch();
      clearInterval(timer);
      window.removeEventListener('online', resume);
      window.removeEventListener('offline', resume);
      window.removeEventListener('focus', resume);
    };
  }, []);
  const message =
    problem ||
    state?.error ||
    (!online
      ? 'Offline · Changes stay on this device until you reconnect.'
      : state?.syncError || '');
  if (!message) return null;
  return (
    <div
      aria-live="polite"
      className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs leading-5 text-muted-foreground"
    >
      <span className="flex-1 basis-56">{message}</span>
      {online && state?.authRequired && (
        <button
          className="text-primary hover:underline"
          onClick={async () => {
            if (window.self !== window.top) {
              window.open(
                window.location.origin + '/',
                '_blank',
                'noopener,noreferrer',
              );
              return;
            }
            const result = await authClient.signIn.social({
              provider: 'google',
              callbackURL: '/',
              errorCallbackURL: '/?error=google',
            });
            if (result.error)
              setProblem(
                result.error.message || 'Could not open Google sign-in.',
              );
          }}
        >
          Sign in
        </button>
      )}
      {online && state?.conflict && (
        <details className="basis-full rounded border border-white/10 p-3">
          <summary className="cursor-pointer text-foreground">
            Review conflicting edit
          </summary>
          <p className="mt-2">On the server: {state.conflict.title}</p>
          <p className="whitespace-pre-wrap">{state.conflict.notes}</p>
          <p className="mt-1">
            Your version:{' '}
            {materialize(state).tasks.find((t) => t.id === state.conflict?.id)
              ?.title || 'Deleted on this device'}
          </p>
          <button
            className="mt-2 text-primary hover:underline"
            onClick={() => void retryOffline(true)}
          >
            Apply my queued change
          </button>
        </details>
      )}
      {online &&
        (state?.error || state?.syncError) &&
        !state.authRequired &&
        !state.conflict && (
          <button
            className="text-primary hover:underline"
            onClick={() => void retryOffline()}
          >
            Retry
          </button>
        )}
      {!!state?.jobs.length && (state.error || state.syncError) && (
        <button
          className="hover:text-foreground"
          onClick={() => {
            const url = URL.createObjectURL(
              new Blob(
                [
                  JSON.stringify(
                    { ...materialize(state), pending: state.jobs },
                    null,
                    2,
                  ),
                ],
                { type: 'application/json' },
              ),
            );
            const link = document.createElement('a');
            link.href = url;
            link.download = 'todo-offline-backup.json';
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          }}
        >
          Export edits
        </button>
      )}
    </div>
  );
}
export function OfflineRegistration() {
  useEffect(() => {
    if (
      !('serviceWorker' in navigator) ||
      process.env.NODE_ENV !== 'production'
    )
      return;
    void navigator.serviceWorker
      .register('/sw.js', { updateViaCache: 'none' })
      .then(() => navigator.storage?.persist?.())
      .catch((error) => console.error('Offline installation failed', error));
  }, []);
  return null;
}
