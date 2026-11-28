import { TaskScheduleProvider } from '@/src/components/TaskSchedule';
import { Button } from '@/src/components/ui/button';
import { Toaster } from '@/src/components/ui/sonner';
import { TooltipProvider } from '@/src/components/ui/tooltip';
import { AccountBoundary } from '@/src/features/workspace/AccountBoundary';
import Workspace from '@/src/features/workspace/Workspace';
import PlannerPage from '@/src/features/workspace/PlannerPage';
import { PlannerShell } from '@/src/features/workspace/PlannerShell';
import { WorkspaceCommands } from '@/src/features/workspace/WorkspaceCommands';
import { WorkspaceSession } from '@/src/features/workspace/WorkspaceSession';
import { queryClient } from '@/src/lib/query';
import { ThemeProvider } from '@/src/lib/theme';
import { RealtimeSync } from '@/src/features/workspace/RealtimeSync';
import { startWorkspaceEvents, useStore } from '@/src/store';
import {
  parseCalendarSearch,
  parseWeekSearch,
} from '@/src/features/calendar/view-state';
import {
  Link,
  Outlet,
  createRootRoute,
  createRoute,
  createRouter,
  lazyRouteComponent,
  redirect,
  useRouterState,
  useRouter,
} from '@tanstack/react-router';
import { QueryClientProvider } from '@tanstack/react-query';
import { useEffect, type ReactNode } from 'react';
import { LucideProvider } from 'lucide-react';

// The SPA route tree replaces the former Vinext pages one-to-one (plans/06 §4).
// The account gate stays a single reactive boundary inside the root so boot,
// session-expiry, and ?next redirects keep their exact loading visuals; the
// router itself owns all client navigation.

function AppShell({ children }: { children: ReactNode }) {
  useEffect(() => {
    const stop = startWorkspaceEvents();
    void useStore.getState().boot();
    return stop;
  }, []);
  useEffect(() => {
    if (
      process.env.NODE_ENV !== 'production' ||
      !('serviceWorker' in navigator)
    )
      return;

    const worker = navigator.serviceWorker;
    const warmNotes = () => {
      if (worker.controller && navigator.onLine)
        void import('@/src/features/notes/NotesPage').catch(() => {});
    };
    worker.addEventListener('controllerchange', warmNotes);
    window.addEventListener('online', warmNotes);
    warmNotes();
    void worker
      .register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then((registration) => registration.update())
      .catch(() => {
        // The app remains usable if service workers are unavailable.
      });
    return () => {
      worker.removeEventListener('controllerchange', warmNotes);
      window.removeEventListener('online', warmNotes);
    };
  }, []);
  return children;
}

function RouteShell() {
  const location = useRouterState({ select: (state) => state.location });
  const pathname = location.pathname;
  const router = useRouter();
  useEffect(() => {
    if (!/^\/(today|inbox|someday|week|projects)(?:\/|$)/.test(pathname))
      return;
    const params = new URLSearchParams(location.searchStr);
    if (!params.has('layout')) return;
    params.delete('layout');
    const search = params.toString();
    void router.navigate({
      href:
        pathname +
        (search ? '?' + search : '') +
        (location.hash ? '#' + location.hash : ''),
      replace: true,
      resetScroll: false,
    });
  }, [pathname, location.searchStr, location.hash, router]);
  const planner =
    ['/projects', '/account'].includes(pathname) ||
    /^\/notes(?:\/|$)/.test(pathname);
  return planner ? (
    <PlannerShell>
      <Outlet />
    </PlannerShell>
  ) : (
    <Outlet />
  );
}

function RootLayout() {
  return (
    <LucideProvider strokeWidth={1.75}>
      <AppShell>
        <ThemeProvider>
          <TooltipProvider>
            <QueryClientProvider client={queryClient}>
              <TaskScheduleProvider>
                <AccountBoundary>
                  <WorkspaceSession>
                    {/* The realtime socket lives next to the sync schedule and
                      only exists while the workspace is ready (plans/07 §4). */}
                    <RealtimeSync />
                    <WorkspaceCommands>
                      <RouteShell />
                    </WorkspaceCommands>
                  </WorkspaceSession>
                </AccountBoundary>
              </TaskScheduleProvider>
            </QueryClientProvider>
            <Toaster
              position="bottom-right"
              offset={{ right: 16, bottom: 16 }}
              mobileOffset={{
                bottom: 'calc(76px + env(safe-area-inset-bottom))',
                right: '12px',
              }}
              swipeDirections={['left', 'right']}
              closeButton
              toastOptions={{ className: 'font-sans text-[13px]' }}
            />
          </TooltipProvider>
        </ThemeProvider>
      </AppShell>
    </LucideProvider>
  );
}

function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-[392px] flex-col justify-center gap-4 px-5">
      <h1 className="text-xl font-semibold">Page not found</h1>
      <p className="text-sm text-muted-foreground">
        This page could not be found.
      </p>
      <Button asChild className="w-fit">
        <Link to="/today">Back to Today</Link>
      </Button>
    </main>
  );
}

const rootRoute = createRootRoute({
  component: RootLayout,
  notFoundComponent: NotFound,
});

// Sign-in and the secondary pages are only needed on navigation, so keep their
// code (including the Better Auth client) out of the workspace boot chunk.
const SignInPage = lazyRouteComponent(
  () => import('@/src/components/Auth'),
  'Auth',
);
const ProjectsRoutePage = lazyRouteComponent(
  () => import('@/src/features/projects/ProjectsPage'),
  'ProjectsPage',
);
const AccountRoutePage = lazyRouteComponent(
  () => import('@/src/features/account/AccountPage'),
  'AccountPage',
);

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  // The account boundary redirects to sign-in or the workspace after checking
  // the session.
  component: () => null,
});

const signInRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/sign-in',
  component: SignInPage,
});

const calendarRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/calendar',
  // Zod-validated view/date state (plans/02 §2): bad or missing params fall
  // back to the week view at today instead of erroring.
  validateSearch: parseCalendarSearch,
  component: () => <Workspace />,
});

const weekRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/week',
  validateSearch: parseWeekSearch,
  component: () => <PlannerPage />,
});

const todayRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/today',
  component: () => <PlannerPage />,
});

const inboxRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/inbox',
  component: () => <PlannerPage />,
});

// Keep existing bookmarks and shared links working.
const legacySomedayRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/someday',
  beforeLoad: ({ location }) => {
    throw redirect({
      href:
        '/inbox' +
        location.searchStr +
        (location.hash ? '#' + location.hash : ''),
      replace: true,
    });
  },
});

const projectsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/projects',
  validateSearch: (search): { view?: 'archived' } =>
    search.view === 'archived' ? { view: 'archived' } : {},
  component: ProjectsRoutePage,
});

const projectRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/projects/$projectId',
  component: () => <PlannerPage />,
});

const notesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/notes',
  component: lazyRouteComponent(
    () => import('@/src/features/notes/NotesPage'),
    'NotesPage',
  ),
});
const noteDetailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/notes/$noteId',
  component: lazyRouteComponent(
    () => import('@/src/features/notes/NotesPage'),
    'NoteRoutePage',
  ),
});

const accountRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/account',
  component: AccountRoutePage,
});

const routeTree = rootRoute.addChildren([
  indexRoute,
  signInRoute,
  weekRoute,
  todayRoute,
  calendarRoute,
  inboxRoute,
  legacySomedayRoute,
  projectsRoute,
  projectRoute,
  accountRoute,
  notesRoute,
  noteDetailRoute,
]);

export function createAppRouter() {
  return createRouter({
    routeTree,
    scrollRestoration: ({ location }) =>
      /^\/(today|inbox|week|projects|notes|account)(?:\/|$)/.test(
        location.pathname,
      ),
    scrollToTopSelectors: ['#planner-content'],
  });
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}
