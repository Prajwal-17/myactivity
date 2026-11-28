import {
  Archive,
  CalendarBlank,
  CalendarDays,
  ChevronsLeft,
  ChevronRight,
  ChevronDown,
  Hash,
  Inbox,
  Keyboard,
  LogOut,
  MagnifyingGlass,
  Moon,
  Plus,
  Sun,
} from '@/src/components/ui/icons';
import { useRouter, useRouterState } from '@tanstack/react-router';
import { useWorkspaceCommands } from '@/src/features/workspace/WorkspaceCommands';
import { useWorkspaceNavigation } from '@/src/features/workspace/navigation';
import { calendarUrl } from '@/src/features/calendar/view-state';
import { useWorkspaceSession } from '@/src/features/workspace/WorkspaceSession';
import { dayKey, shiftDay } from '@myactivity/shared/domain/dates';
import { projectText } from '@/src/lib/project-colors';
import { useStore } from '@/src/store';
import { useShallow } from 'zustand/react/shallow';
import type { Project } from '@myactivity/shared/domain';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArchivedProjects } from './ArchivedProjects';
import { Logo } from './Logo';
import { useTheme } from '@/src/lib/theme';
import { Button } from './ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';
import { Kbd } from './ui/kbd';

/* Sidebar: search, counted navigation, projects with an overflow-fading
   scroll region, and a footer of capture plus the account pill. Rare
   controls (theme, shortcuts, settings, archive) live in the account
   menu so the rail stays navigation and capture. */

function CountBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="nav-count grid h-5 min-w-5 shrink-0 place-items-center rounded-md bg-transparent px-1.5 text-[11px] font-medium tabular-nums text-muted-foreground">
      {count}
    </span>
  );
}

function ThemeMenuItem() {
  const { preference, setPreference } = useTheme();
  const dark = preference === 'dark';
  const Icon = dark ? Sun : Moon;
  return (
    <DropdownMenuItem
      onSelect={() => setPreference(dark ? 'light' : 'dark')}
      className="gap-2.5 text-[13px]"
    >
      <Icon size={16} />
      {dark ? 'Switch to light theme' : 'Switch to dark theme'}
    </DropdownMenuItem>
  );
}

const isApple =
  typeof navigator !== 'undefined' &&
  /Mac|iPhone|iPad|iPod/.test(navigator.userAgent);

export function Sidebar({
  onAdd,
  onProject,
  onCollapse,
  onShortcuts,
}: {
  onAdd: () => void;
  onProject: (project?: Project) => void;
  onCollapse: () => void;
  onShortcuts: () => void;
}) {
  const openCommands = useWorkspaceCommands();
  const {
    projects: allProjects,
    tasks,
    pendingCount,
    user,
    logout,
  } = useStore(
    useShallow((state) => ({
      projects: state.projects,
      tasks: state.tasks,
      pendingCount: state.pendingCount,
      user: state.user,
      logout: state.logout,
    })),
  );
  const router = useRouter();
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  const { view } = useWorkspaceNavigation();
  const { selectedDate, calendarView } = useWorkspaceSession();
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [projectsOpen, setProjectsOpen] = useState(true);
  const today = dayKey();
  const projects = allProjects.filter((project) => !project.archived);
  const open = tasks.filter((task) => !task.done);
  const displayName = user?.email
    ? user.email.split('@')[0].replace(/^\w/, (c) => c.toUpperCase())
    : 'Account';
  const initial = displayName.charAt(0).toUpperCase();
  const counts = useMemo(() => {
    const horizon = shiftDay(today, 6);
    return {
      today: open.filter((task) => task.date === today).length,
      next7: open.filter(
        (task) => task.date && task.date >= today && task.date <= horizon,
      ).length,
      inbox: open.filter((task) => !task.projectId).length,
      byProject: (id: string | null) =>
        open.filter((task) => task.projectId === id).length,
    };
  }, [open, today]);
  // The projects list fades at the cut only when it actually overflows,
  // so a short list never wears a scroll affordance.
  const projectsListRef = useRef<HTMLElement>(null);
  const [projectsOverflow, setProjectsOverflow] = useState(false);
  useEffect(() => {
    const el = projectsListRef.current;
    if (!el) return;
    const update = () =>
      setProjectsOverflow(el.scrollHeight - el.scrollTop > el.clientHeight + 4);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    el.addEventListener('scroll', update, { passive: true });
    return () => {
      observer.disconnect();
      el.removeEventListener('scroll', update);
    };
  }, [projects, projectsOpen]);
  // Calendar view targets: Today → day at today, Next 7 days → week,
  // Calendar → month. Agenda stays reachable through `A` and the palette.
  const calendarNav = [
    {
      id: 'today',
      name: 'Today',
      icon: Sun,
      active: pathname === '/today',
      count: counts.today,
      action: () => router.navigate({ href: '/today' }),
    },
    {
      id: 'next7',
      name: 'Next 7 days',
      icon: CalendarBlank,
      active: pathname === '/week',
      count: counts.next7,
      action: () => router.navigate({ href: '/week?date=' + selectedDate }),
    },
    {
      id: 'calendar',
      name: 'Calendar',
      icon: CalendarDays,
      active: pathname === '/calendar' && calendarView !== 'agenda',
      count: null,
      action: () =>
        router.navigate({ href: calendarUrl('week', selectedDate) }),
    },
    {
      id: 'inbox',
      name: 'Inbox',
      icon: Inbox,
      active: pathname === '/inbox' || pathname === '/someday',
      count: counts.inbox,
      action: () => router.navigate({ href: '/inbox' }),
    },
  ] as const;
  return (
    <div className="flex h-full min-h-0 flex-col gap-1 p-2">
      <div className="flex h-11 shrink-0 items-center justify-between px-2">
        <Logo small />
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="size-8 text-sidebar-foreground hover:bg-secondary hover:text-foreground active:scale-95 motion-reduce:active:scale-none"
              aria-label="Collapse sidebar"
              aria-controls="desktop-sidebar"
              aria-expanded
              onClick={onCollapse}
            >
              <ChevronsLeft size={18} />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" sideOffset={6}>
            Collapse sidebar ({isApple ? '⌘B' : 'Ctrl B'})
          </TooltipContent>
        </Tooltip>
      </div>
      {/* Search well — opens the ⌘K palette */}
      <button
        type="button"
        className="flex h-8 w-full shrink-0 items-center gap-2 rounded-lg bg-muted px-2.5 text-left text-[13px] font-normal text-muted-foreground transition-[background-color,transform] duration-feedback hover:bg-secondary active:scale-[0.99] motion-reduce:active:scale-100"
        onClick={openCommands}
        aria-label="Search"
      >
        <MagnifyingGlass size={15} />
        <span className="min-w-0 flex-1">Search</span>
        <Kbd>{isApple ? '⌘K' : 'Ctrl K'}</Kbd>
      </button>
      {/* Counted navigation */}
      <nav
        className="flex shrink-0 flex-col gap-0.5 pt-2"
        aria-label="Task lists"
      >
        {calendarNav.map((item) => (
          <NavItem
            key={item.id}
            icon={item.icon}
            name={item.name}
            active={item.active}
            count={item.count}
            onClick={item.action}
          />
        ))}
      </nav>
      {/* Projects: pinned header, scrolling list, fade at the cut */}
      <div className="flex min-h-0 flex-1 flex-col pt-3">
        <div className="flex shrink-0 items-center justify-between px-2.5 pb-1">
          <h2>
            <button
              type="button"
              aria-expanded={projectsOpen}
              aria-controls="sidebar-project-list"
              onClick={() => setProjectsOpen(!projectsOpen)}
              className="group flex h-7 items-center gap-1 text-[12px] font-medium text-muted-foreground hover:text-foreground"
            >
              <ChevronDown
                size={13}
                className={`transition-transform duration-feedback motion-reduce:transition-none ${projectsOpen ? '' : '-rotate-90'}`}
                aria-hidden="true"
              />
              Projects
            </button>
          </h2>
          <Button
            variant="ghost"
            size="icon"
            className="size-6 rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground"
            onClick={() => onProject()}
            aria-label="Add project"
          >
            <Plus size={14} />
          </Button>
        </div>
        {projectsOpen && (
          <div id="sidebar-project-list" className="relative min-h-0 flex-1">
            <nav
              ref={projectsListRef}
              className="h-full min-h-0 overflow-y-auto pb-1"
              aria-label="Projects"
            >
              {projects.map((project) => (
                <div
                  key={project.id}
                  className="project-nav-row flex min-w-0 items-center"
                >
                  <NavItem
                    icon={undefined}
                    active={view === `project:${project.id}`}
                    dot={
                      <Hash
                        size={16}
                        className={`shrink-0 ${projectText[project.color as keyof typeof projectText] || 'text-muted-foreground'}`}
                        aria-hidden="true"
                      />
                    }
                    name={project.name}
                    count={counts.byProject(project.id)}
                    onClick={() =>
                      router.navigate({
                        href: `/projects/${encodeURIComponent(project.id)}`,
                      })
                    }
                  />
                </div>
              ))}
              {!projects.length && (
                <Button
                  variant="ghost"
                  className="h-auto w-full justify-start whitespace-normal px-2.5 py-2 text-left text-[12px] font-normal leading-5 text-muted-foreground"
                  onClick={() => onProject()}
                >
                  Create a project
                </Button>
              )}
            </nav>
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-0 bottom-0 h-7 bg-gradient-to-t from-sidebar to-transparent transition-opacity duration-200 motion-reduce:transition-none ${projectsOverflow ? 'opacity-100' : 'opacity-0'}`}
            />
          </div>
        )}
      </div>
      {/* Footer: capture above the account pill */}
      <div className="flex shrink-0 flex-col gap-1.5 pb-1 pt-2">
        <Button
          className="h-9 min-w-0 justify-center gap-2 rounded-md bg-primary text-[13px] font-medium text-primary-foreground transition-[background-color,transform] duration-feedback hover:bg-primary-hover active:scale-[0.99] motion-reduce:active:scale-100"
          onClick={onAdd}
          aria-keyshortcuts="Alt+N"
        >
          <Plus size={16} />
          <span>New task</span>
          <Kbd className="border-0 bg-primary-foreground/10 text-primary-foreground">
            Alt N
          </Kbd>
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              className="group flex h-10 w-full shrink-0 items-center gap-2.5 rounded-lg px-2! text-left text-muted-foreground hover:bg-secondary active:scale-[0.99] data-[state=open]:bg-secondary data-[state=open]:text-foreground motion-reduce:active:scale-none"
              aria-label="Account menu"
            >
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-secondary text-[12px] font-semibold text-foreground">
                {initial}
              </span>
              <span className="min-w-0 flex-1 truncate text-left text-[13px] font-medium text-foreground">
                {displayName}
              </span>
              <ChevronRight
                size={14}
                className="shrink-0 text-muted-foreground transition-transform duration-200 ease-out group-hover:translate-x-0.5 group-data-[state=open]:rotate-90 motion-reduce:transition-none"
              />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            side="top"
            align="start"
            sideOffset={6}
            className="sidebar-account-menu w-[max(248px,var(--radix-dropdown-menu-trigger-width))] min-w-0 rounded-lg p-1 outline-none"
          >
            <DropdownMenuLabel className="flex items-center gap-2.5 px-2 py-2.5 font-normal">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-secondary text-[12px] font-semibold text-foreground">
                {initial}
              </span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate text-[13px] font-semibold leading-5 text-foreground">
                  {displayName}
                </span>
                <span className="truncate text-[11px] leading-4 text-muted-foreground">
                  {user?.email}
                </span>
              </span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <ThemeMenuItem />
            <DropdownMenuItem
              onSelect={() => onShortcuts()}
              className="gap-2.5 text-[13px]"
            >
              <Keyboard size={16} />
              Keyboard shortcuts
              <Kbd className="ml-auto">Alt /</Kbd>
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => setArchiveOpen(true)}
              className="gap-2.5 text-[13px]"
            >
              <Archive size={16} />
              Archived projects
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              disabled={pendingCount > 0}
              onSelect={() => void logout()}
              className="gap-2.5 text-[13px] data-[highlighted]:bg-destructive/10 data-[highlighted]:text-destructive-foreground data-[highlighted]:*:[svg]:text-destructive-foreground"
            >
              <LogOut size={16} /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <ArchivedProjects
        open={archiveOpen}
        onOpenChange={setArchiveOpen}
        mobile={false}
      />
    </div>
  );
}

function NavItem({
  icon: Icon,
  dot,
  name,
  active,
  count,
  onClick,
}: {
  icon?: React.ComponentType<{ size?: number; className?: string }>;
  dot?: React.ReactNode;
  name: string;
  active?: boolean;
  count?: number | null;
  onClick: () => void;
}) {
  return (
    <div className="relative flex min-w-0 flex-1 items-center">
      <Button
        variant="ghost"
        className={`nav-item relative flex h-8 min-h-8 w-full items-center gap-2 rounded-md px-2.5 text-left text-[13px] font-normal text-sidebar-foreground transition-[background-color,color,transform] duration-feedback hover:bg-secondary hover:text-foreground active:scale-[0.99] motion-reduce:active:scale-100 [&_.nav-count]:text-muted-foreground ${
          active
            ? 'bg-sidebar-accent font-medium text-sidebar-accent-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground [&_svg]:text-sidebar-accent-foreground'
            : ''
        }`}
        onClick={onClick}
        aria-current={active ? 'page' : undefined}
        title={name}
      >
        {dot ?? (Icon ? <Icon size={16} /> : null)}
        <span className="min-w-0 flex-1 truncate">{name}</span>
        <CountBadge count={count ?? 0} />
      </Button>
    </div>
  );
}
