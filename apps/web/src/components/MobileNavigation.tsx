import { useRouter, useRouterState } from '@tanstack/react-router';
import {
  CalendarDays,
  Folder,
  Inbox,
  Plus,
  UserRound,
  Notebook,
} from '@/src/components/ui/icons';
import { useWorkspaceNavigation } from '@/src/features/workspace/navigation';
import { dayKey, weekNumber } from '@myactivity/shared/domain/dates';
import type { View } from '@myactivity/shared/domain';
import { Button } from './ui/button';
export function MobileNavigation({
  onAdd,
  hideAdd = false,
  onNavigate,
}: {
  onAdd: () => void;
  hideAdd?: boolean;
  onNavigate: (view: View) => void;
}) {
  const router = useRouter();
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  const { view } = useWorkspaceNavigation();
  return (
    <>
      {!hideAdd && (
        <Button
          className="mobile-fab hidden max-[760px]:fixed max-[760px]:bottom-[calc(72px_+_env(safe-area-inset-bottom))] max-[760px]:right-4 max-[760px]:z-[34] max-[760px]:h-12 max-[760px]:w-12 max-[760px]:rounded-full max-[760px]:shadow-capture max-[760px]:flex"
          size="icon"
          aria-label="Add task"
          onClick={onAdd}
        >
          <Plus size={23} />
        </Button>
      )}
      <nav
        className="fixed inset-x-0 bottom-0 z-[35] hidden grid-cols-5 border-t border-border bg-sidebar px-1 pb-[max(7px,env(safe-area-inset-bottom))] pt-1.5 max-[760px]:grid max-[760px]:[&_button]:flex max-[760px]:[&_button]:h-12 max-[760px]:[&_button]:flex-col max-[760px]:[&_button]:gap-1 max-[760px]:[&_button]:rounded-md max-[760px]:[&_button]:text-[11px] max-[760px]:[&_button]:text-muted-foreground max-[760px]:[&_button.active]:bg-accent max-[760px]:[&_button.active]:text-primary-text"
        aria-label="Mobile navigation"
      >
        {[
          { id: 'inbox', label: 'Someday', icon: Inbox },
          {
            id: 'upcoming',
            label: `Week ${weekNumber(dayKey())}`,
            icon: CalendarDays,
          },
        ].map((item) => (
          <Button
            key={item.id}
            variant="ghost"
            className={
              pathname !== '/projects' &&
              pathname !== '/account' &&
              pathname !== '/writing' &&
              view === item.id
                ? 'active [&_.nav-count]:text-primary-text'
                : ''
            }
            onClick={() => onNavigate(item.id as 'inbox' | 'upcoming')}
          >
            <item.icon size={20} />
            <span>{item.label}</span>
          </Button>
        ))}
        <Button
          variant="ghost"
          className={
            pathname.startsWith('/projects')
              ? 'active [&_.nav-count]:text-primary-text'
              : ''
          }
          onClick={() => router.navigate({ href: '/projects' })}
        >
          <Folder size={20} />
          <span>Projects</span>
        </Button>
        <Button
          variant="ghost"
          className={pathname === '/writing' ? 'active' : ''}
          aria-current={pathname === '/writing' ? 'page' : undefined}
          onClick={() => router.navigate({ href: '/writing' })}
        >
          <Notebook size={20} />
          <span>Writing</span>
        </Button>
        <Button
          variant="ghost"
          className={pathname === '/account' ? 'active' : ''}
          aria-current={pathname === '/account' ? 'page' : undefined}
          onClick={() => router.navigate({ href: '/account' })}
        >
          <UserRound size={20} />
          <span>Profile</span>
        </Button>
      </nav>
    </>
  );
}
