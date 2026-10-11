import { authClient } from '@/lib/auth-client';
import { GoogleLogo, SpinnerGap } from '@/src/components/ui/icons';
import { useState } from 'react';
import { Button } from './ui/button';
import { ThemeControl } from './ThemeControl';
import { useSearchParams } from 'next/navigation';
import { signInDestination } from '@/src/features/workspace/routes';
import { Logo } from './Logo';

export function Auth() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const searchParams = useSearchParams();
  const destination = signInDestination(searchParams.get('next'));
  const errorCallbackURL =
    '/sign-in?' +
    new URLSearchParams({
      error: 'google',
      ...(destination !== '/week' ? { next: destination } : {}),
    }).toString();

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
            Sign in to ToDo
          </h1>
          <p className="mt-2 text-[13px] leading-6 text-muted-foreground">
            Use your Google account to continue.
          </p>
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
          {(error || searchParams.has('error')) && (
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
