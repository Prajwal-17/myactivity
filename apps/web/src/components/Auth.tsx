import { authClient } from '@/lib/auth-client';
import { SpinnerGap } from '@/src/components/ui/icons';
import { useState } from 'react';
import { Button } from './ui/button';
import { ThemeControl } from './ThemeControl';
import { useRouterState } from '@tanstack/react-router';
import { signInDestination } from '@/src/features/workspace/routes';
import { Logo } from './Logo';

export function Auth() {
  const local = typeof __LOCAL_DEV__ !== 'undefined' && __LOCAL_DEV__;
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const search = useRouterState({
    select: (state) =>
      state.location.search as Record<string, string | undefined>,
  });
  const destination = signInDestination(search.next ?? null);
  const errorCallbackURL =
    '/sign-in?' +
    new URLSearchParams({
      error: 'google',
      ...(destination !== '/week' ? { next: destination } : {}),
    }).toString();

  async function signInLocal() {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/auth/local', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      if (!response.ok) {
        const result = (await response.json()) as { error?: string };
        throw new Error(result.error || 'Local sign-in failed.');
      }
      window.location.assign(destination);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Could not connect. Please try again.',
      );
      setLoading(false);
    }
  }

  async function signIn() {
    setLoading(true);
    setError('');
    try {
      const result = await authClient.signIn.social({
        provider: 'google',
        callbackURL: destination,
        errorCallbackURL,
      });
      if (result.error) {
        setError('Google sign-in is unavailable. Please try again.');
        setLoading(false);
      }
    } catch {
      setError('Could not connect. Please try again.');
      setLoading(false);
    }
  }

  return (
    <main className="auth-page flex min-h-[100dvh] items-center justify-center px-6 py-12">
      <div className="absolute right-5 top-5">
        <ThemeControl />
      </div>
      <div className="w-full max-w-[400px] rounded-xl border border-border bg-card p-6 sm:p-8">
        <div className="flex">
          <Logo />
        </div>
        <div className="mt-8 border-t border-border pt-6 text-left">
          <h1 className="text-[20px] font-semibold tracking-[-0.3px]">
            Sign in to MyActivity
          </h1>
          <p className="mt-2 text-[13px] leading-6 text-muted-foreground">
            {local
              ? 'Local development only. Your data stays in this local workspace.'
              : 'Use your Google account to continue.'}
          </p>
          {local ? (
            <form
              className="mt-7 space-y-3 text-left"
              onSubmit={(event) => {
                event.preventDefault();
                void signInLocal();
              }}
            >
              <label htmlFor="local-email" className="text-sm">
                Local workspace email
              </label>
              <input
                id="local-email"
                type="email"
                required
                maxLength={254}
                autoComplete="email"
                className="h-11 w-full rounded-md border border-border bg-card px-3 text-sm"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
              <Button type="submit" disabled={loading} className="w-full">
                {loading ? 'Opening…' : 'Open local workspace'}
              </Button>
            </form>
          ) : (
            <Button
              variant="outline"
              className="mt-7 h-11 w-full gap-2.5 bg-card text-[14px] font-medium hover:bg-accent"
              disabled={loading}
              onClick={() => void signIn()}
            >
              {loading ? (
                <SpinnerGap className="size-[18px] animate-spin" />
              ) : (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="size-[18px]"
                >
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.65l-3.57-2.77c-.99.66-2.25 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.11A6.6 6.6 0 0 1 5.49 12c0-.73.13-1.44.35-2.11V7.05H2.18a11 11 0 0 0 0 9.9l3.66-2.84Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.36c1.62 0 3.06.56 4.2 1.64l3.15-3.15A10.57 10.57 0 0 0 12 1a11 11 0 0 0-9.82 6.05l3.66 2.84C6.71 7.29 9.14 5.36 12 5.36Z"
                  />
                </svg>
              )}
              {loading ? 'Connecting…' : 'Continue with Google'}
            </Button>
          )}
          {(error || search.error) && (
            <p
              className="mt-4 text-[12px] leading-5 text-destructive-foreground"
              role="alert"
            >
              {error ||
                'Could not sign in. Use the Google account linked to this workspace.'}
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
