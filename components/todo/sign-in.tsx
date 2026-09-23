'use client';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import Image from 'next/image';
import { authClient } from '@/lib/auth-client';
import { LoaderCircle } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';

export function SignIn() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const params = useSearchParams();
  const message =
    error ||
    (params.has('error')
      ? 'Could not sign in. Use the Google account linked to your workspace.'
      : '');
  return (
    <main className="min-h-dvh grid place-items-center px-6">
      <Card className="w-full max-w-sm -mt-[6vh] p-6">
        <CardContent className="p-0">
          <Image
            src="/todo.svg"
            width={48}
            height={48}
            alt="ToDo"
            className="mb-6"
          />
          <h1 className="text-[30px] font-semibold leading-tight tracking-tight">
            A little space for your work.
          </h1>
          <p className="mt-3 mb-7 text-sm text-muted-foreground">
            Your tasks, notes, and everything in between.
          </p>
          <Button
            variant="ghost"
            disabled={busy}
            className="flex w-full items-center justify-center gap-3 rounded-lg bg-foreground px-5 py-3 text-sm font-medium text-background transition-colors hover:bg-foreground/90 disabled:opacity-60"
            onClick={async () => {
              if (window.self !== window.top) {
                window.open(
                  window.location.origin + '/',
                  '_blank',
                  'noopener,noreferrer',
                );
                return;
              }
              setBusy(true);
              setError('');
              try {
                const result = await authClient.signIn.social({
                  provider: 'google',
                  callbackURL:
                    window.location.pathname + window.location.search,
                  errorCallbackURL: '/?error=google',
                });
                if (result.error) {
                  setError(
                    'Google sign-in is not available yet. Please try again later.',
                  );
                  setBusy(false);
                }
              } catch {
                setError('Could not connect. Please try again.');
                setBusy(false);
              }
            }}
          >
            {busy ? (
              <LoaderCircle size={18} className="animate-spin" />
            ) : (
              <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.6 12.23c0-.71-.06-1.39-.18-2.05H12v3.88h5.38a4.6 4.6 0 0 1-2 3.02v2.51h3.24c1.9-1.75 2.98-4.33 2.98-7.36ZM12 22c2.7 0 4.96-.9 6.62-2.41l-3.24-2.51c-.9.6-2.04.97-3.38.97-2.6 0-4.8-1.76-5.59-4.12H3.07v2.59A10 10 0 0 0 12 22ZM6.41 13.93A6 6 0 0 1 6.1 12c0-.67.12-1.32.31-1.93V7.48H3.07A10 10 0 0 0 2 12c0 1.61.39 3.14 1.07 4.52l3.34-2.59ZM12 5.95c1.47 0 2.79.51 3.83 1.51l2.87-2.87A9.6 9.6 0 0 0 12 2a10 10 0 0 0-8.93 5.48l3.34 2.59C7.2 7.71 9.4 5.95 12 5.95Z"
                />
              </svg>
            )}
            Continue with Google
          </Button>
          {message && (
            <p role="alert" className="mt-4 text-sm text-destructive">
              {message}
            </p>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
