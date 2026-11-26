import { useEffect, type ReactNode } from 'react';
import { useRouter, useRouterState } from '@tanstack/react-router';
import { useStore } from '@/src/store';
import { AppLoading } from '@/src/components/AppLoading';
import { SessionLoading } from '@/src/components/SessionLoading';
import { Button } from '@/src/components/ui/button';
import { signInDestination, signInHref } from './routes';

export function AccountBoundary({ children }: { children: ReactNode }) {
  const mode = useStore((state) => state.mode);
  const user = useStore((state) => state.user);
  const bootError = useStore((state) => state.bootError);
  const boot = useStore((state) => state.boot);
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  const searchRecord = useRouterState({
    select: (state) =>
      state.location.search as Record<string, string | undefined>,
  });
  const router = useRouter();
  const search = new URLSearchParams(
    Object.entries(searchRecord).filter(
      (entry): entry is [string, string] => entry[1] !== undefined,
    ),
  ).toString();
  const destination = signInDestination(searchRecord.next ?? null);
  const redirectTo =
    mode === 'auth' && pathname !== '/sign-in'
      ? signInHref(pathname, search ? '?' + search : '')
      : user &&
          mode !== 'error' &&
          (pathname === '/sign-in' || pathname === '/')
        ? destination
        : null;

  useEffect(() => {
    if (redirectTo) void router.navigate({ href: redirectTo, replace: true });
  }, [redirectTo, router]);

  if ((mode === 'loading' && !user) || (mode === 'auth' && redirectTo))
    return <SessionLoading />;
  if (mode === 'loading' || redirectTo)
    return pathname === '/week' ||
      redirectTo?.startsWith('/week') ||
      pathname === '/calendar' ||
      redirectTo?.startsWith('/calendar') ? (
      // The calendar route gets the calendar-shell skeleton; other surfaces
      // keep the compact workspace loader until Phase 6 restyles them.
      <AppLoading />
    ) : (
      <SessionLoading workspace />
    );
  if (mode === 'error')
    return (
      <main className="mx-auto max-w-lg px-5 py-12" role="alert">
        <h1 className="mb-3 text-xl font-semibold">
          Couldn’t load your workspace
        </h1>
        <p className="mb-4">{bootError}</p>
        <Button onClick={() => void boot()}>Try again</Button>
      </main>
    );
  return children;
}
