import { cn } from '@/src/lib/utils';
import { authClient } from '@/lib/auth-client';
import { GoogleLogo, SpinnerGap } from '@/src/components/ui/icons';
import { useState } from 'react';
import { Button } from './ui/button';
import { ThemeControl } from './ThemeControl';

export function Logo({ small = false }: { small?: boolean }) {
  return (
    <span
      className={cn(
        'brand inline-flex items-center gap-[11px] text-[29px] font-[680] tracking-[-1px] text-foreground',
        small
          ? 'brand-small gap-2 text-[15px] font-[650] tracking-[-0.3px] [&_.brand-mark]:size-5 [&_.brand-mark]:gap-[2px] [&_.brand-mark]:rounded-[6px] [&_.brand-mark]:pl-[5px] [&_.brand-mark]:[transform:none] [&_.brand-mark_i]:h-[1.5px] [&_.brand-mark_i]:w-[10px] [&_.brand-mark_i:nth-child(2)]:w-[7px] [&_.brand-mark_i:nth-child(3)]:w-[5px]'
          : '',
      )}
    >
      <span className="brand-mark flex h-[31px] w-[31px] rotate-[-3deg] flex-col justify-center gap-1 rounded-[9px] bg-primary pl-2 [&_i]:block [&_i]:h-[2.5px] [&_i]:w-4 [&_i]:rounded-[3px] [&_i]:bg-primary-foreground [&_i:nth-child(2)]:w-3 [&_i:nth-child(3)]:w-2">
        <i />
        <i />
        <i />
      </span>
      <span>
        ToDo
        <span className="brand-period text-primary-text">.</span>
      </span>
    </span>
  );
}

export function Auth() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function signIn() {
    setLoading(true);
    setError('');
    try {
      const result = await authClient.signIn.social({
        provider: 'google',
        callbackURL: '/week',
        errorCallbackURL: '/week?error=google',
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
          {(error ||
            (typeof window !== 'undefined' &&
              new URLSearchParams(window.location.search).has('error'))) && (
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
