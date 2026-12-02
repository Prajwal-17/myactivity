import { useEffect, type ReactNode } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { useStore } from '@/src/store';
import { AppLoading } from '@/src/components/AppLoading';
import { AccessLayout } from '@/src/components/AccessLayout';
import { SessionLoading } from '@/src/components/SessionLoading';
import { Button } from '@/src/components/ui/button';
import { signInDestination, signInHref, taskListView } from './routes';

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
  if (mode === 'loading' || redirectTo) {
    const loadingView = taskListView(redirectTo?.split('?')[0] ?? pathname);
    return loadingView ? (
      <AppLoading view={loadingView} />
    ) : (
      <SessionLoading workspace />
    );
  }
  if (mode === 'error')
    return (
      <AccessLayout title="Couldn’t load your workspace">
        <div
          className="grid gap-2 text-sm leading-5 text-muted-foreground"
          role="alert"
        >
          <p>{bootError}</p>
          {canRecoverWorkspace && (
            <p>
              You can reload from the server and keep a backup of this browser’s
              saved copy. Changes in the backup won’t sync automatically.
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button className="h-11 px-4" onClick={() => void boot()}>
            Try again
          </Button>
          {canRecoverWorkspace && (
            <Button
              variant="outline"
              className="h-11 px-4"
              onClick={() => void boot(true)}
            >
              Back up and reopen
            </Button>
          )}
        </div>
      </AccessLayout>
    );
  return children;
}
