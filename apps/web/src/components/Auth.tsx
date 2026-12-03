import { authClient } from '@/lib/auth-client';
import { SpinnerGap } from '@/src/components/ui/icons';
import { useState } from 'react';
import { Button } from './ui/button';
import { useSearchParams } from 'react-router';
import {
  defaultWorkspacePath,
  signInDestination,
} from '@/src/features/workspace/routes';
import { AccessLayout } from './AccessLayout';
import { Input } from './ui/input';
import googleMark from './google-g.png?inline';

export function Auth() {
  const local = typeof __LOCAL_DEV__ !== 'undefined' && __LOCAL_DEV__;
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [searchParams] = useSearchParams();
  const destination = signInDestination(searchParams.get('next'));
  const errorCallbackURL =
    '/sign-in?' +
    new URLSearchParams({
      error: 'google',
      ...(destination !== defaultWorkspacePath ? { next: destination } : {}),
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
    <AccessLayout
      title="Sign in to your workspace"
      description={
        local
          ? 'Local development only. Your data stays in this local workspace.'
          : 'Use your linked Google account.'
      }
      prominent
    >
      {local ? (
        <form
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void signInLocal();
          }}
        >
          <div className="grid gap-2">
            <label htmlFor="local-email" className="text-sm font-medium">
              Local workspace email
            </label>
            <Input
              id="local-email"
              type="email"
              required
              maxLength={254}
              autoComplete="email"
              className="h-11 border-input"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>
          <Button type="submit" disabled={loading} className="h-11 w-full">
            {loading ? 'Opening…' : 'Open local workspace'}
          </Button>
        </form>
      ) : (
        <Button
          type="button"
          variant="outline"
          className="min-h-12 w-full gap-2.5 border-input bg-card px-4 py-2 whitespace-normal"
          disabled={loading}
          onClick={() => void signIn()}
        >
          {loading ? (
            <SpinnerGap
              className="size-[18px] motion-safe:animate-spin"
              aria-hidden="true"
            />
          ) : (
            <img
              src={googleMark}
              width={18}
              height={18}
              alt=""
              className="size-[18px] shrink-0 object-contain"
            />
          )}
          {loading ? 'Connecting…' : 'Continue with Google'}
        </Button>
      )}
      <output className="sr-only">
        {loading &&
          (local ? 'Opening local workspace…' : 'Connecting to Google…')}
      </output>
      {!loading && (error || searchParams.has('error')) && (
        <p
          className="text-sm leading-5 text-destructive-foreground"
          role="alert"
        >
          {error ||
            'Could not sign in. Use the Google account linked to this workspace.'}
        </p>
      )}
    </AccessLayout>
  );
}
