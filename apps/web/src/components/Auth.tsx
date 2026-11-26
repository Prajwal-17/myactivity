import { authClient } from '@/lib/auth-client';
import { GoogleLogo, SpinnerGap } from '@/src/components/ui/icons';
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
      <div className="w-full max-w-[360px]">
        <div className="flex justify-center">
          <Logo />
        </div>
        <div className="mt-10 border-t border-border pt-8 text-center">
          <h1 className="text-[22px] font-[620] tracking-[-0.45px]">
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
                <GoogleLogo className="size-[18px]" weight="bold" />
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
