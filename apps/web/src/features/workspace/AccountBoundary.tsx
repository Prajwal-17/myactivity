import { useEffect, type ReactNode } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { useStore } from '@/src/store';
import { AppLoading } from '@/src/components/AppLoading';
import { SessionLoading } from '@/src/components/SessionLoading';
import { Button } from '@/src/components/ui/button';
import { signInDestination, signInHref, workspaceDate } from './routes';
import { dayKey } from '@myactivity/shared/domain/dates';

export function AccountBoundary({ children }: { children: ReactNode }) {
  const mode = useStore((state) => state.mode);
  const user = useStore((state) => state.user);
  const bootError = useStore((state) => state.bootError);
  const canRecoverWorkspace = useStore((state) => state.canRecoverWorkspace);
  const boot = useStore((state) => state.boot);
  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();
  const navigateTo = useNavigate();
  const search = searchParams.toString();
  const destination = signInDestination(searchParams.get('next'));
  const redirectTo =
    mode === 'auth' && pathname !== '/sign-in'
      ? signInHref(pathname, search ? '?' + search : '')
      : user &&
          mode !== 'error' &&
          (pathname === '/sign-in' || pathname === '/')
        ? destination
        : null;

  useEffect(() => {
    if (redirectTo) void navigateTo(redirectTo, { replace: true });
  }, [redirectTo, navigateTo]);

  if ((mode === 'loading' && !user) || (mode === 'auth' && redirectTo))
    return <SessionLoading />;
  if (mode === 'loading' || redirectTo)
    return pathname === '/week' || redirectTo?.startsWith('/week') ? (
      <AppLoading
        selectedDate={workspaceDate(
          new URLSearchParams(redirectTo?.split('?')[1] ?? search).get('date'),
          dayKey(),
        )}
      />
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
        {canRecoverWorkspace && (
          <p className="mb-4">
            You can reload from the server and keep a backup of this browser’s
            saved copy. Changes in the backup won’t sync automatically.
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => void boot()}>Try again</Button>
          {canRecoverWorkspace && (
            <Button variant="outline" onClick={() => void boot(true)}>
              Back up and reopen
            </Button>
          )}
        </div>
      </main>
    );
  return children;
}
