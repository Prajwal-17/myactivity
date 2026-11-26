import {
  Archive,
  CalendarBlank,
  CalendarDays,
  Inbox,
  Keyboard,
  ListChecks,
  LogOut,
  Moon,
  PanelLeftClose,
  Notebook,
  Plus,
  Sun,
} from '@/src/components/ui/icons';
import { useRouter, useRouterState } from '@tanstack/react-router';
import { useWorkspaceNavigation } from '@/src/features/workspace/navigation';
import {
  MiniMonth,
  type MiniMonthDots,
} from '@/src/features/calendar/MiniMonth';
import { calendarUrl } from '@/src/features/calendar/view-state';
import { useWorkspaceSession } from '@/src/features/workspace/WorkspaceSession';
import { dayKey, shiftDay } from '@myactivity/shared/domain/dates';
import { projectFill } from '@/src/lib/project-colors';
import { useStore } from '@/src/store';
import { useShallow } from 'zustand/react/shallow';
import type { Project } from '@myactivity/shared/domain';
import { useMemo, useState } from 'react';
import { ArchivedProjects } from './ArchivedProjects';
import { Logo } from './Logo';
import { useTheme } from '@/src/lib/theme';
import { Button } from './ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';
import { Checkbox } from './ui/checkbox';
import { Kbd } from './ui/kbd';

/* Sidebar (plans/02 §1): the sunken rail inspired by Any.do — account block on
 * top, mini-month, counted navigation, projects with `+` and visibility
 * checkboxes, and the New task pill pinned to the bottom. */

function CountBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="nav-count grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-muted px-1.5 text-[11px] font-medium tabular-nums text-muted-foreground">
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

export function Sidebar({
  onAdd,
  onShortcuts,
  onProject,
  onCollapse,
}: {
  onAdd: () => void;
  onShortcuts: () => void;
  onProject: (project?: Project) => void;
  onCollapse: () => void;
}) {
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
  const { selectedDate, calendarView, hiddenProjects, setProjectVisibility } =
    useWorkspaceSession();
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [miniMonth, setMiniMonth] = useState(dayKey);
  const today = dayKey();
  const writing = pathname === '/writing';
  const projects = allProjects.filter((project) => !project.archived);
  const archivedCount = allProjects.filter(
    (project) => project.archived,
  ).length;
  const open = tasks.filter((task) => !task.done);
  const counts = useMemo(() => {
    const horizon = shiftDay(today, 7);
    return {
      today: open.filter((task) => task.date === today).length,
      next7: open.filter(
        (task) => task.date && task.date >= today && task.date <= horizon,
      ).length,
      all: open.length,
      inbox: open.filter((task) => !task.projectId).length,
      byProject: (id: string | null) =>
        open.filter((task) => task.projectId === id).length,
    };
  }, [open, today]);
  const dots: MiniMonthDots = useMemo(() => {
    const visible = new Set(
      projects
        .filter((project) => !hiddenProjects.includes(project.id))
        .map((project) => project.id),
    );
    const map = new Map<string, string[]>();
    for (const task of tasks) {
      if (!task.date || task.done) continue;
      if (task.projectId && !visible.has(task.projectId)) continue;
      const project = allProjects.find((p) => p.id === task.projectId);
      if (project?.archived) continue;
      const hues = map.get(task.date) ?? [];
      const hue = project
        ? projectFill[project.color as keyof typeof projectFill]
        : null;
      if (hue && !hues.includes(hue)) hues.push(hue);
      map.set(task.date, hues);
    }
    return map;
  }, [tasks, allProjects, projects, hiddenProjects]);

  // Calendar view targets: Today → day at today, Next 7 days → week,
  // Calendar → month, All tasks → agenda (plans/02 §1.3).
  const calendarNav = [
    {
      id: 'today',
      name: 'Today',
      icon: Sun,
      active: pathname === '/calendar' && calendarView === 'day',
      count: counts.today,
      action: () => router.navigate({ href: calendarUrl('day', today) }),
    },
    {
      id: 'next7',
      name: 'Next 7 days',
      icon: CalendarBlank,
      active: pathname === '/calendar' && calendarView === 'week',
      count: counts.next7,
      action: () =>
        router.navigate({ href: calendarUrl('week', selectedDate) }),
    },
    {
      id: 'calendar',
      name: 'Calendar',
      icon: CalendarDays,
      active: pathname === '/calendar' && calendarView === 'month',
      count: null,
      action: () =>
        router.navigate({ href: calendarUrl('month', selectedDate) }),
    },
    {
      id: 'all',
      name: 'All tasks',
      icon: ListChecks,
      active: pathname === '/calendar' && calendarView === 'agenda',
      count: counts.all,
      action: () => router.navigate({ href: calendarUrl('agenda', today) }),
    },
  ] as const;
  return (
    <div className="sidebar-body flex h-full min-h-0 flex-col gap-1 overflow-y-auto p-3">
      <div className="flex h-10 shrink-0 items-center justify-between px-1">
        <Logo small />
        <Button
          variant="ghost"
          size="icon"
          className="size-8 text-sidebar-foreground"
          aria-label="Collapse sidebar"
          aria-controls="desktop-sidebar"
          aria-expanded
          onClick={onCollapse}
        >
          <PanelLeftClose size={18} />
        </Button>
      </div>
      {/* Account block */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="flex shrink-0 items-center gap-2.5 rounded-full p-1.5 text-left hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring"
            aria-label="Account menu"
          >
            <span
              className="grid size-8 shrink-0 place-items-center rounded-full bg-secondary text-[13px] font-medium text-foreground"
              aria-hidden="true"
            >
              {user?.email?.charAt(0).toUpperCase() || 'U'}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14px] font-medium leading-5 text-foreground">
                {user?.email?.split('@')[0] || 'Account'}
              </span>
              <span className="block truncate text-[11px] leading-4 text-subtle-foreground">
                {user?.email}
              </span>
            </span>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="bottom" align="start" sideOffset={8}>
          <DropdownMenuLabel className="truncate text-[13px] font-medium">
            {user?.email}
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <ThemeMenuItem />
          <DropdownMenuItem
            onSelect={onShortcuts}
            className="gap-2.5 text-[13px]"
          >
            <Keyboard size={16} /> Keyboard shortcuts
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={pendingCount > 0}
            onSelect={() => void logout()}
            className="gap-2.5 text-[13px]"
          >
            <LogOut size={16} /> Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {/* Mini-month */}
      <div className="shrink-0 pb-1 pt-2">
        <MiniMonth
          month={miniMonth}
          onMonthChange={setMiniMonth}
          selectedDate={selectedDate}
          onSelect={(date) =>
            router.navigate({ href: calendarUrl('day', date) })
          }
          dots={dots}
          droppable
        />
      </div>
      {/* Counted navigation */}
      <nav className="flex shrink-0 flex-col gap-0.5" aria-label="Task lists">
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
        <NavItem
          icon={Inbox}
          name="Someday"
          active={view === 'inbox' && !writing}
          count={counts.inbox}
          onClick={() => router.navigate({ href: '/someday' })}
        />
        <NavItem
          icon={Notebook}
          name="Writing"
          active={writing}
          onClick={() => router.navigate({ href: '/writing' })}
        />
      </nav>
      {/* Projects */}
      <div className="flex min-h-0 flex-1 flex-col pt-3">
        <div className="flex shrink-0 items-center justify-between px-2.5 pb-1">
          <h2 className="text-[12px] font-medium text-muted-foreground">
            Projects
          </h2>
          <Button
            variant="ghost"
            size="icon"
            className="size-6 rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground"
            onClick={() => onProject()}
            aria-label="Add project"
          >
            <Plus size={14} />
          </Button>
        </div>
        <nav
          className="min-h-0 flex-1 overflow-y-auto pb-1"
          aria-label="Projects"
        >
          {projects.map((project) => {
            const hidden = hiddenProjects.includes(project.id);
            return (
              <div
                key={project.id}
                className="project-nav-row group/relative relative flex items-center"
                data-project-hidden={hidden || undefined}
              >
                <NavItem
                  icon={undefined}
                  active={view === `project:${project.id}`}
                  dot={
                    <span
                      className={`size-2.5 shrink-0 rounded-full ${projectFill[project.color as keyof typeof projectFill] || 'bg-border'}`}
                      aria-hidden="true"
                    />
                  }
                  name={project.name}
                  count={counts.byProject(project.id)}
                  dimmed={hidden}
                  onClick={() =>
                    router.navigate({
                      href: `/projects/${encodeURIComponent(project.id)}`,
                    })
                  }
                  trailing={
                    <Checkbox
                      checked={!hidden}
                      onCheckedChange={(checked) =>
                        setProjectVisibility(project.id, checked === true)
                      }
                      aria-label={
                        hidden
                          ? `Show ${project.name} in calendar views`
                          : `Hide ${project.name} from calendar views`
                      }
                      className="size-4 opacity-0 group-hover/relative:opacity-100 focus-visible:opacity-100 data-[state=checked]:opacity-100"
                    />
                  }
                />
              </div>
            );
          })}
          {!projects.length && (
            <Button
              variant="ghost"
              className="h-auto w-full justify-start whitespace-normal px-2.5 py-2 text-left text-[12px] font-normal leading-5 text-muted-foreground"
              onClick={() => onProject()}
            >
              Create a project
            </Button>
          )}
          {archivedCount > 0 && (
            <NavItem
              icon={Archive}
              name="…archived"
              onClick={() => setArchiveOpen(true)}
            />
          )}
        </nav>
      </div>
      {/* Bottom action pill */}
      <div className="sticky bottom-0 mt-auto shrink-0 bg-sidebar pb-1 pt-2">
        <Button
          className="h-9 w-full justify-center gap-2 rounded-full bg-primary text-[13px] font-medium text-primary-foreground hover:bg-primary-hover"
          onClick={onAdd}
          aria-keyshortcuts="Alt+N"
        >
          <Plus size={16} />
          <span>New task</span>
          <Kbd className="border-0 bg-[#ffffff22] text-primary-foreground">
            Alt N
          </Kbd>
        </Button>
        <Button
          variant="ghost"
          className="mt-0.5 h-8 w-full justify-start gap-2.5 px-2.5 text-[12px] font-normal text-muted-foreground hover:text-foreground [&_[data-slot=kbd]]:ml-auto [&_[data-slot=kbd]]:border-0 [&_[data-slot=kbd]]:bg-transparent"
          onClick={onShortcuts}
        >
          <Keyboard size={15} />
          <span>Shortcuts</span>
          <Kbd>Alt /</Kbd>
        </Button>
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
  dimmed,
  onClick,
  trailing,
}: {
  icon?: React.ComponentType<{ size?: number; className?: string }>;
  dot?: React.ReactNode;
  name: string;
  active?: boolean;
  count?: number | null;
  dimmed?: boolean;
  onClick: () => void;
  trailing?: React.ReactNode;
}) {
  return (
    <Button
      variant="ghost"
      className={`nav-item relative flex h-8 min-h-8 w-full items-center gap-2.5 rounded-full px-2.5 text-left text-[14px] font-normal text-sidebar-foreground hover:bg-secondary hover:text-foreground [&_.nav-count]:text-muted-foreground ${
        active
          ? 'bg-secondary font-medium text-foreground [&_svg]:text-primary-text'
          : ''
      }`}
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      title={name}
    >
      {dot ?? (Icon ? <Icon size={18} /> : null)}
      <span
        className={`min-w-0 flex-1 truncate ${dimmed ? 'text-subtle-foreground line-through decoration-subtle-foreground/60' : ''}`}
      >
        {name}
      </span>
      {trailing}
      <CountBadge count={count ?? 0} />
    </Button>
  );
}
