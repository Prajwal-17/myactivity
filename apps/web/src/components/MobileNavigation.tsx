import { useRouter, useRouterState } from '@tanstack/react-router';
import {
  CalendarDays,
  Folder,
  Inbox,
  Plus,
  UserRound,
} from '@/src/components/ui/icons';
import type { View } from '@myactivity/shared/domain';
import { Button } from './ui/button';

/* Mobile bottom nav (plans/02 §3): Today / Inbox / Projects / Account,
 * with the FAB opening quick-create. */
export function MobileNavigation({
  onAdd,
  hideAdd = false,
  onNavigate,
  fabOnly = false,
}: {
  onAdd: () => void;
  hideAdd?: boolean;
  onNavigate: (view: View) => void;
  fabOnly?: boolean;
}) {
  const router = useRouter();
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  const tabClass =
    'flex h-12 w-full min-w-0 flex-col items-center justify-center gap-1 rounded-md px-0! text-[11px] text-muted-foreground';
  return (
    <>
      {!hideAdd && (
        <Button
          className="mobile-fab hidden max-[760px]:fixed max-[760px]:bottom-[calc(72px_+_env(safe-area-inset-bottom))] max-[760px]:right-4 max-[760px]:z-[34] max-[760px]:h-12 max-[760px]:w-12 max-[760px]:rounded-lg max-[760px]:shadow-capture max-[760px]:flex"
          size="icon"
          aria-label="Add task"
          onClick={onAdd}
        >
          <Plus size={23} />
        </Button>
      )}
      {!fabOnly && (
        <nav
          className="fixed inset-x-0 bottom-0 z-[35] hidden grid-cols-6 border-t border-border bg-sidebar px-1 pb-[max(7px,env(safe-area-inset-bottom))] pt-1.5 max-[760px]:grid max-[760px]:[&_button.active]:bg-accent max-[760px]:[&_button.active]:text-primary-text"
          aria-label="Mobile navigation"
        >
          <Button
            variant="ghost"
            className={`${tabClass} ${pathname === '/today' ? 'active' : ''}`}
            aria-current={pathname === '/today' ? 'page' : undefined}
            onClick={() => router.navigate({ href: '/today' })}
          >
            <CalendarDays size={20} />
            <span>Today</span>
          </Button>
          <Button
            variant="ghost"
            className={`${tabClass} ${pathname === '/week' ? 'active' : ''}`}
            aria-current={pathname === '/week' ? 'page' : undefined}
            onClick={() => router.navigate({ href: '/week' })}
          >
            <CalendarDays size={20} />
            <span>Week</span>
          </Button>
          <Button
            variant="ghost"
            className={`${tabClass} ${pathname === '/calendar' ? 'active' : ''}`}
            aria-current={pathname === '/calendar' ? 'page' : undefined}
            onClick={() => router.navigate({ href: '/calendar?view=week' })}
          >
            <CalendarDays size={20} />
            <span>Calendar</span>
          </Button>
          <Button
            variant="ghost"
            className={`${tabClass} ${pathname === '/inbox' || pathname === '/someday' ? 'active' : ''}`}
            aria-current={
              pathname === '/inbox' || pathname === '/someday'
                ? 'page'
                : undefined
            }
            onClick={() => onNavigate('inbox')}
          >
            <Inbox size={20} />
            <span>Inbox</span>
          </Button>
          <Button
            variant="ghost"
            className={`${tabClass} ${pathname.startsWith('/projects') ? 'active' : ''}`}
            aria-current={pathname.startsWith('/projects') ? 'page' : undefined}
            onClick={() => router.navigate({ href: '/projects' })}
          >
            <Folder size={20} />
            <span>Projects</span>
          </Button>
          <Button
            variant="ghost"
            className={`${tabClass} ${pathname === '/account' ? 'active' : ''}`}
            aria-current={pathname === '/account' ? 'page' : undefined}
            onClick={() => router.navigate({ href: '/account' })}
          >
            <UserRound size={20} />
            <span>Profile</span>
          </Button>
        </nav>
      )}
    </>
  );
}
