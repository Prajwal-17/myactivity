import {
  Archive,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FolderKanban,
  Hash,
  Inbox,
  Keyboard,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
} from '@/src/components/ui/icons';
import { usePlanningWrites } from '@/src/features/planning/pending-writes';
import { useWorkspaceNavigation } from '@/src/features/workspace/navigation';
import { dayKey, shiftDay, weekNumber, weekStart } from '@/src/lib/dates';
import { projectText } from '@/src/lib/project-colors';
import { useStore } from '@/src/store';
import { useShallow } from 'zustand/react/shallow';
import type { Project } from '@/src/types';
import { useEffect, useRef, useState } from 'react';
import { ArchivedProjects } from './ArchivedProjects';
import { Logo } from './Auth';
import { TaskDestination } from './TaskDestination';
import { ThemeControl } from './ThemeControl';
import { Button } from './ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';
import { Kbd } from './ui/kbd';

function NavigationDestination({
  enabled,
  children,
  ...props
}: Parameters<typeof TaskDestination>[0] & { plain?: boolean }) {
  return props.plain ? (
    <div className={props.className}>{children}</div>
  ) : (
    <TaskDestination {...props} enabled={enabled}>
      {children}
    </TaskDestination>
  );
}

export function Navigation({
  collapsed,
  mobile,
  onCollapse,
  onAdd,
  onShortcuts,
  onProject,
  taskDestinations = true,
}: {
  taskDestinations?: boolean;
  collapsed: boolean;
  mobile: boolean;
  onCollapse: () => void;
  onAdd: () => void;
  onShortcuts: () => void;
  onProject: (project?: Project) => void;
}) {
  const planningCount = usePlanningWrites((s) => s.count);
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
  const { view, navigate } = useWorkspaceNavigation();
  const currentWeekStart = weekStart(dayKey());
  const currentWeekEnd = shiftDay(currentWeekStart, 6);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const projects = allProjects.filter((project) => !project.archived);
  const archivedCount = allProjects.filter(
    (project) => project.archived,
  ).length;
  const [page, setPage] = useState(0);
  const [pageOverrideView, setPageOverrideView] = useState<string | null>(null);
  const [capacity, setCapacity] = useState(6);
  const projectRegion = useRef<HTMLDivElement>(null);
  const compact = collapsed && !mobile;
  const currentWeek = weekNumber(dayKey());
  const navItemClass =
    'nav-item relative flex h-9 min-h-9 w-full items-center justify-start gap-2.5 rounded-md px-2.5 text-left text-[13px] font-[450] text-sidebar-foreground hover:bg-accent hover:text-foreground [&.active]:bg-sidebar-accent [&.active]:font-[550] [&.active]:text-sidebar-accent-foreground [&.active]:before:hidden [&_>_span:first-of-type]:min-w-0 [&_>_span:first-of-type]:flex-1 [&_>_span:first-of-type]:truncate';
  useEffect(() => {
    const element = projectRegion.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) =>
      setCapacity(
        Math.max(1, Math.floor((entry.contentRect.height - 38) / 38)),
      ),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const pages = Math.max(1, Math.ceil(projects.length / capacity));
  const selectedProjectIndex = projects.findIndex(
    (project) => view === `project:${project.id}`,
  );
  const selectedProjectPage =
    selectedProjectIndex < 0
      ? page
      : Math.floor(selectedProjectIndex / capacity);
  const currentPage = Math.min(
    pageOverrideView === view ? page : selectedProjectPage,
    pages - 1,
  );
  function navigatePage(nextPage: number) {
    setPage(nextPage);
    setPageOverrideView(view);
  }
  const active = tasks.filter((t) => !t.done);
  const count = (id: string | null) =>
    active.filter((t) => t.projectId === id).length;
  return (
    <div
      className={`sidebar-body flex h-[100dvh] min-h-0 flex-col overflow-hidden p-3 [&_>_*]:shrink-0 [&_>_.sidebar-projects]:relative [&_>_.sidebar-projects]:min-h-0 [&_>_.sidebar-projects]:flex-1 [&_>_.sidebar-projects]:overflow-hidden [@media(max-height:_600px)]:pt-2 ${compact ? 'sidebar-compact px-2 [&_.sidebar-top]:justify-center [&_.sidebar-add]:justify-center [&_.sidebar-add]:px-0 [&_.nav-item]:justify-center [&_.nav-item]:px-0 [&_.nav-item]:before:hidden [&_.projects-heading]:justify-center [&_.projects-heading]:px-0 [&_.project-pages_button]:w-6' : '[@media(min-width:_1500px)]:px-3'}`}
    >
      <div className="sidebar-top mb-4 flex h-9 min-h-9 items-center justify-between gap-3 px-2">
        {!compact && <Logo small />}
        <div className="flex shrink-0 items-center gap-0.5 [&_.theme-control]:size-8">
          <ThemeControl />
          {!mobile && (
            <Button
              variant="ghost"
              size="icon"
              className="sidebar-collapse size-8 text-muted-foreground"
              aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-expanded={!compact}
              onClick={onCollapse}
              title={compact ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {compact ? (
                <PanelLeftOpen size={18} />
              ) : (
                <PanelLeftClose size={18} />
              )}
            </Button>
          )}
        </div>
      </div>
      <Button
        className="sidebar-add mb-3 h-9 w-full justify-start gap-2.5 rounded-md bg-secondary px-2.5 text-[13px] font-medium text-secondary-foreground shadow-none hover:bg-accent [&_svg]:text-primary-text [&_span]:flex-1 [&_span]:text-left [&_[data-slot=kbd]]:border-0 [&_[data-slot=kbd]]:bg-transparent [&_[data-slot=kbd]]:text-[10px] [&_[data-slot=kbd]]:text-muted-foreground"
        variant="secondary"
        onClick={onAdd}
        title="Add task"
        aria-label={compact ? 'Add task' : undefined}
      >
        <Plus size={18} />
        {!compact && (
          <>
            <span>Add task</span>
            <Kbd>Alt N</Kbd>
          </>
        )}
      </Button>
      <nav className="main-nav flex flex-col gap-[2px]" aria-label="Task lists">
        {(
          [
            { id: 'inbox', name: 'Someday', icon: Inbox, count: count(null) },
            { id: 'calendar', name: 'Calendar', icon: CalendarDays, count: 0 },
            { id: 'curiosity', name: 'Curiosity', icon: Plus, count: 0 },
            {
              id: 'upcoming',
              name: `Week ${currentWeek}`,
              icon: CalendarDays,
              count: active.filter(
                (t) =>
                  t.date &&
                  t.date >= currentWeekStart &&
                  t.date <= currentWeekEnd &&
                  !allProjects.find((p) => p.id === t.projectId)?.archived,
              ).length,
            },
          ] as const
        ).map((item) => (
          <NavigationDestination
            plain={!taskDestinations}
            key={item.id}
            id={item.id}
            projectId={null}
            enabled={item.id === 'inbox'}
          >
            <Button
              variant="ghost"
              className={`${navItemClass} ${view === item.id ? 'active [&_.nav-count]:text-muted-foreground [&_svg]:text-primary-text' : ''}`}
              onClick={() => navigate(item.id)}
              aria-current={view === item.id ? 'page' : undefined}
              aria-label={compact ? item.name : undefined}
              title={item.name}
            >
              <item.icon size={18} />
              {!compact && (
                <>
                  <span>{item.name}</span>
                  <span className="nav-count min-w-5 text-right text-[11px] text-subtle-foreground [font-variant-numeric:tabular-nums]">
                    {item.count || ''}
                  </span>
                </>
              )}
            </Button>
          </NavigationDestination>
        ))}
      </nav>
      <div className="projects-heading flex items-center justify-between px-2.5 pb-1.5 pt-5 text-[11px] font-[550] text-muted-foreground [&_button:last-child]:size-7">
        {!compact && (
          <div className="flex h-7 items-center gap-2.5" aria-label="Projects">
            <FolderKanban size={16} />
            <span>Projects</span>
          </div>
        )}
        <Button
          variant="ghost"
          size="icon"
          onClick={() => onProject()}
          aria-label="Add project"
          title="Add project"
        >
          <Plus size={16} />
        </Button>
      </div>
      <div ref={projectRegion} className="sidebar-projects">
        <nav
          className="project-nav flex flex-col gap-[2px]"
          aria-label="Projects"
        >
          {projects
            .slice(currentPage * capacity, (currentPage + 1) * capacity)
            .map((project) => (
              <NavigationDestination
                plain={!taskDestinations}
                key={project.id}
                id={project.id}
                projectId={project.id}
                className={`project-nav-row relative rounded-md [&.active_.nav-item]:bg-sidebar-accent [&.active_.nav-item]:font-[550] [&.active_.nav-item]:text-sidebar-accent-foreground [&.active_.project-edit]:bg-accent [&:focus-within_.nav-count]:text-foreground [&:hover_.nav-count]:text-foreground ${view === `project:${project.id}` ? 'active [&_.nav-count]:text-muted-foreground' : ''}`}
              >
                <Button
                  variant="ghost"
                  className={navItemClass}
                  onClick={() => navigate(`project:${project.id}`)}
                  aria-current={
                    view === `project:${project.id}` ? 'page' : undefined
                  }
                  aria-label={compact ? project.name : undefined}
                  title={project.name}
                >
                  <Hash
                    size={16}
                    className={`${projectText[project.color as keyof typeof projectText] || ''}`}
                  />
                  {!compact && (
                    <>
                      <span>{project.name}</span>
                      <span className="nav-count min-w-5 text-right text-[11px] text-subtle-foreground [font-variant-numeric:tabular-nums]">
                        {count(project.id) || ''}
                      </span>
                    </>
                  )}
                </Button>
              </NavigationDestination>
            ))}
          {!projects.length && !compact && (
            <Button
              variant="ghost"
              className="empty-projects h-auto w-full justify-start whitespace-normal px-2.5 py-2 text-left text-[12px] font-normal leading-5 text-muted-foreground"
              onClick={() => onProject()}
            >
              Create a project
            </Button>
          )}
        </nav>
        {pages > 1 && (
          <div className="project-pages flex items-center justify-between h-[32px] text-subtle-foreground text-[10px] [&_button]:w-[26px] [&_button]:h-[28px]">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Previous projects"
              disabled={currentPage === 0}
              onClick={() => navigatePage(currentPage - 1)}
            >
              <ChevronLeft size={15} />
            </Button>
            {!compact && (
              <span aria-live="polite">
                {currentPage + 1} / {pages}
              </span>
            )}
            <Button
              variant="ghost"
              size="icon"
              aria-label="Next projects"
              disabled={currentPage >= pages - 1}
              onClick={() => navigatePage(currentPage + 1)}
            >
              <ChevronRight size={15} />
            </Button>
          </div>
        )}
      </div>
      {!compact && (
        <Button
          variant="ghost"
          className="mt-1 h-9 w-full justify-start gap-2.5 px-2.5 text-[13px] font-normal text-muted-foreground hover:text-foreground"
          onClick={() => setArchiveOpen(true)}
        >
          <Archive size={16} />
          <span className="flex-1 text-left">Archived projects</span>
          {archivedCount > 0 && (
            <span className="min-w-5 text-right text-[11px] tabular-nums text-subtle-foreground">
              {archivedCount}
            </span>
          )}
        </Button>
      )}
      {!compact && (
        <Button
          variant="ghost"
          className="mt-0.5 h-9 w-full justify-start gap-2.5 px-2.5 text-[13px] font-normal text-muted-foreground hover:text-foreground [&_[data-slot=kbd]]:ml-auto [&_[data-slot=kbd]]:border-0 [&_[data-slot=kbd]]:bg-transparent [&_[data-slot=kbd]]:text-[10px] [&_[data-slot=kbd]]:text-muted-foreground"
          onClick={onShortcuts}
        >
          <Keyboard size={16} />
          <span>Keyboard shortcuts</span>
          <Kbd>Alt /</Kbd>
        </Button>
      )}
      <div className="sidebar-account mt-3 border-t border-sidebar-border pt-3">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              className={`w-full justify-start gap-2.5 overflow-hidden rounded-md text-[12px] font-normal text-sidebar-foreground hover:bg-accent hover:text-foreground ${compact ? 'h-9 justify-center px-0' : 'h-9 px-2.5'}`}
              aria-label="Account"
              title={compact ? 'Account' : undefined}
            >
              <span
                className="grid size-5 shrink-0 place-items-center rounded-full bg-secondary text-[10px] font-semibold text-secondary-foreground"
                aria-hidden="true"
              >
                {user?.email?.charAt(0).toUpperCase() || 'U'}
              </span>
              {!compact && (
                <>
                  <span
                    className="min-w-0 flex-1 truncate text-left"
                    title={user?.email}
                  >
                    {user?.email}
                  </span>
                  <ChevronDown size={15} />
                </>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            side={compact ? 'right' : 'top'}
            align="start"
            sideOffset={8}
            className="max-w-[280px]"
          >
            <DropdownMenuLabel
              className="truncate text-[13px] font-medium"
              title={user?.email}
            >
              {user?.email}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              disabled={pendingCount + planningCount > 0}
              onSelect={() => void logout()}
              className="text-[14px]"
            >
              <LogOut size={16} /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <ArchivedProjects
        open={archiveOpen}
        onOpenChange={setArchiveOpen}
        mobile={mobile}
      />
    </div>
  );
}
