import {
  Archive,
  ChevronDown,
  CircleHelp,
  CircleIcon,
  LogOut,
  Plus,
  Settings,
} from '@/src/components/ui/icons';
import { useWorkspaceNavigation } from '@/src/features/workspace/navigation';
import type { TaskListView } from '@/src/features/workspace/routes';
import {
  matchesTaskList,
  taskListGroups,
  taskLists,
} from '@/src/features/workspace/task-lists';
import { dayKey, shiftDay } from '@myactivity/shared/domain/dates';
import { useStore } from '@/src/store';
import { useShallow } from 'zustand/react/shallow';
import type { Project } from '@myactivity/shared/domain';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { TaskDestination } from './TaskDestination';
import { ThemeControl } from './ThemeControl';
import { Button } from './ui/button';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from './ui/collapsible';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';

const navItemClass =
  'nav-item h-8 w-full min-w-0 justify-start gap-2.5 rounded-md px-2.5 text-left text-sm font-medium text-sidebar-foreground focus-visible:ring-inset [--task-list-icon-cutout:var(--sidebar)] hover:bg-sidebar-accent/65 hover:text-foreground hover:[--task-list-icon-cutout:var(--sidebar-accent)] aria-[current=page]:bg-sidebar-accent aria-[current=page]:text-sidebar-accent-foreground aria-[current=page]:hover:bg-sidebar-accent aria-[current=page]:[--task-list-icon-cutout:var(--sidebar-accent)]';
const countedLists = [...taskListGroups[0], ...taskListGroups[1]];

export function Navigation({
  onShortcuts,
  onProject,
}: {
  onShortcuts: () => void;
  onProject: () => void;
}) {
  const { allProjects, tasks, pendingCount, user, logout } = useStore(
    useShallow((state) => ({
      allProjects: state.projects,
      tasks: state.tasks,
      pendingCount: state.pendingCount,
      user: state.user,
      logout: state.logout,
    })),
  );
  const { view, navigate } = useWorkspaceNavigation();
  const navigateTo = useNavigate();
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [projectsOpen, setProjectsOpen] = useState(true);
  const [scrolled, setScrolled] = useState(false);
  const [canScrollDown, setCanScrollDown] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const scrollContentRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = scrollRef.current;
    const content = scrollContentRef.current;
    if (!element || !content) return;
    const update = () => {
      setScrolled(element.scrollTop > 0);
      setCanScrollDown(
        element.scrollTop + element.clientHeight < element.scrollHeight - 1,
      );
    };
    const observer = new ResizeObserver(update);
    observer.observe(element);
    observer.observe(content);
    update();
    element.addEventListener('scroll', update, { passive: true });
    return () => {
      observer.disconnect();
      element.removeEventListener('scroll', update);
    };
  }, []);
  const projects = allProjects.filter((project) => !project.archived);
  const archivedIds = new Set(
    allProjects
      .filter((project) => project.archived)
      .map((project) => project.id),
  );
  const today = dayKey();
  const tomorrow = shiftDay(today, 1);
  const listCounts: Partial<Record<TaskListView, number>> = {};
  const totals = new Map<string | null, { total: number; open: number }>();
  for (const task of tasks) {
    const count = totals.get(task.projectId) ?? { total: 0, open: 0 };
    count.total++;
    if (!task.done) {
      count.open++;
      if (!archivedIds.has(task.projectId ?? '')) {
        for (const list of countedLists) {
          if (matchesTaskList(task, list, today, tomorrow))
            listCounts[list] = (listCounts[list] ?? 0) + 1;
        }
      }
    }
    totals.set(task.projectId, count);
  }

  return (
    <div className="flex h-full min-h-0 flex-col px-2 py-2.5">
      <div className="mb-4 flex shrink-0 items-center gap-1">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              className="h-8 min-w-0 shrink justify-start gap-1.5 rounded-md px-1.5 text-sidebar-foreground hover:bg-sidebar-accent data-[state=open]:bg-sidebar-accent"
              aria-label="Account"
              title={user?.email}
            >
              <span
                className="grid size-5 shrink-0 place-items-center rounded-full border border-sidebar-border bg-background text-[10px] font-semibold"
                aria-hidden="true"
              >
                {user?.email?.charAt(0).toUpperCase() || 'U'}
              </span>
              <span className="truncate text-sm font-medium">
                {user?.email || 'Account'}
              </span>
              <ChevronDown className="size-3.5 text-muted-foreground" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            sideOffset={6}
            className="min-w-48 max-w-64"
          >
            <DropdownMenuLabel
              className="truncate text-[13px]"
              title={user?.email}
            >
              {user?.email}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => void navigateTo('/account')}>
              <Settings className="size-4" /> Settings
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={pendingCount > 0}
              onSelect={() => void logout()}
            >
              <LogOut className="size-4" /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <div className="ml-auto flex shrink-0 items-center gap-0.5 [&_.theme-control]:size-8 [&_.theme-control[aria-pressed=true]]:bg-transparent [&_.theme-control[aria-pressed=true]:hover]:bg-sidebar-accent">
          <ThemeControl />
        </div>
      </div>

      <div className="relative min-h-0 flex-1">
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 top-0 z-10 h-4 bg-gradient-to-b from-sidebar to-transparent transition-opacity duration-feedback ${scrolled ? 'opacity-100' : 'opacity-0'}`}
        />
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 bottom-0 z-10 h-4 bg-gradient-to-t from-sidebar to-transparent transition-opacity duration-feedback ${canScrollDown ? 'opacity-100' : 'opacity-0'}`}
        />
        <div ref={scrollRef} className="sidebar-scroll h-full overflow-y-auto">
          <div ref={scrollContentRef}>
            <nav
              className="main-nav shrink-0 space-y-4"
              aria-label="Task lists"
            >
              {taskListGroups.map((group) => (
                <div key={group[0]} className="space-y-0.5">
                  {group.map((id) => {
                    const { label, icon: Icon, tone, fill } = taskLists[id];
                    const count = listCounts[id];
                    const row = (
                      <Button
                        key={id}
                        variant="ghost"
                        className={navItemClass}
                        onClick={() => navigate(id)}
                        aria-current={view === id ? 'page' : undefined}
                        aria-label={label}
                      >
                        <Icon
                          aria-hidden="true"
                          className={`size-3.5 ${tone} ${fill}`}
                        />
                        <span className="min-w-0 flex-1 truncate">{label}</span>
                        {count && (
                          <span className="text-2xs tabular-nums text-subtle-foreground">
                            {count}
                          </span>
                        )}
                      </Button>
                    );
                    return id === 'inbox' ? (
                      <TaskDestination
                        key={id}
                        id={id}
                        projectId={null}
                        className="rounded-lg"
                      >
                        {row}
                      </TaskDestination>
                    ) : (
                      row
                    );
                  })}
                </div>
              ))}
            </nav>

            <Collapsible
              open={projectsOpen}
              onOpenChange={setProjectsOpen}
              className="mt-4"
            >
              <div className="flex shrink-0 items-center justify-between">
                <CollapsibleTrigger className="min-w-0 flex-1 px-2.5 text-xs">
                  Your projects
                  <ChevronDown aria-hidden="true" />
                </CollapsibleTrigger>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="text-muted-foreground"
                  onClick={onProject}
                  aria-label="Add project"
                  title="Add project"
                >
                  <Plus className="size-3.5" />
                </Button>
              </div>
              <CollapsibleContent className="project-collapse overflow-hidden">
                <nav className="project-nav" aria-label="Projects">
                  {projects.map((project: Project) => {
                    const count = totals.get(project.id);
                    const progress = count
                      ? (count.total - count.open) / count.total
                      : 0;
                    const destination = `project:${project.id}` as const;
                    return (
                      <TaskDestination
                        key={project.id}
                        id={project.id}
                        projectId={project.id}
                        className="rounded-lg"
                      >
                        <Button
                          variant="ghost"
                          className={navItemClass}
                          onClick={() => navigate(destination)}
                          aria-current={
                            view === destination ? 'page' : undefined
                          }
                          title={project.name}
                        >
                          <span
                            aria-hidden="true"
                            className="relative size-4 shrink-0 text-project-blue"
                          >
                            <CircleIcon className="size-full" />
                            {progress > 0 && (
                              <span
                                className="absolute inset-[3px] rounded-full"
                                style={{
                                  background: `conic-gradient(currentColor ${progress}turn, transparent 0)`,
                                }}
                              />
                            )}
                          </span>
                          <span className="min-w-0 flex-1 truncate">
                            {project.name}
                          </span>
                        </Button>
                      </TaskDestination>
                    );
                  })}
                </nav>
              </CollapsibleContent>
            </Collapsible>
          </div>
        </div>
      </div>

      <Collapsible
        open={archiveOpen}
        onOpenChange={setArchiveOpen}
        className="mt-2 shrink-0"
      >
        <CollapsibleTrigger asChild>
          <Button
            variant="ghost"
            className={`${navItemClass} text-muted-foreground`}
          >
            <Archive className="size-3.5" />
            <span className="flex-1 truncate">Archived projects</span>
            {archivedIds.size > 0 && (
              <span className="text-2xs tabular-nums text-subtle-foreground">
                {archivedIds.size}
              </span>
            )}
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent className="sidebar-scroll max-h-40 overflow-y-auto">
          {allProjects
            .filter((project) => project.archived)
            .map((project) => (
              <Button
                key={project.id}
                variant="ghost"
                className={navItemClass}
                onClick={() => navigate(`project:${project.id}`)}
                aria-current={
                  view === `project:${project.id}` ? 'page' : undefined
                }
              >
                <CircleIcon className="size-4 text-project-blue" />
                <span className="min-w-0 truncate">{project.name}</span>
              </Button>
            ))}
        </CollapsibleContent>
      </Collapsible>

      <div className="mt-2 shrink-0">
        <Button
          variant="ghost"
          size="icon-sm"
          className="rounded-full text-muted-foreground"
          onClick={onShortcuts}
          aria-label="Keyboard shortcuts"
          title="Keyboard shortcuts"
        >
          <CircleHelp className="size-4.5" strokeWidth={1.5} />
        </Button>
      </div>
    </div>
  );
}
