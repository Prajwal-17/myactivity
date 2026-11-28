import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useRouterState } from '@tanstack/react-router';
import {
  CalendarDays,
  Folder,
  FileText,
  Inbox,
  Keyboard,
  MagnifyingGlass,
  PanelLeftOpen,
  Plus,
  Settings2,
  Sun,
} from '@/src/components/ui/icons';
import { useDroppable } from '@dnd-kit/core';
import type { Project } from '@myactivity/shared/domain';
import { projectFill } from '@/src/lib/project-colors';
import { Button } from '@/src/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/src/components/ui/dialog';
import { useWorkspaceCommands } from './WorkspaceCommands';
import { SyncStatus } from './SyncStatus';
import { ShortcutsDialog } from './ShortcutsDialog';
import { useStore } from '@/src/store';
import { ProjectEditor } from '@/src/components/ProjectEditor';
import { Kbd } from '@/src/components/ui/kbd';
import { dayKey } from '@myactivity/shared/domain/dates';
import { Dialog as DialogPrimitive } from 'radix-ui';

const destinations = [
  { href: '/today', label: 'Today', Icon: Sun },
  { href: '/inbox', label: 'Inbox', Icon: Inbox },
  { href: '/week', label: 'Upcoming', Icon: CalendarDays },
  { href: '/projects', label: 'Projects', Icon: Folder },
  { href: '/notes', label: 'Notes', Icon: FileText },
] as const;

export function PlannerShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  const hash = useRouterState({ select: (state) => state.location.hash });
  const [shortcuts, setShortcuts] = useState(false);
  const [newProject, setNewProject] = useState(false);
  const count = useStore(
    (state) =>
      state.tasks.filter(
        (task) => !task.projectId && !task.parentId && !task.done,
      ).length,
  );
  const projects = useStore((state) => state.projects);
  const search = useWorkspaceCommands();
  const [drawer, setDrawer] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const previousPath = useRef(pathname);
  useLayoutEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    if (hash || pathname.startsWith('/notes/')) return;
    const heading = scrollRef.current?.querySelector<HTMLElement>('h1');
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    } else scrollRef.current?.focus({ preventScroll: true });
  }, [pathname, hash]);
  function navigation(surface: string) {
    return (
      <div className="flex h-full min-h-0 flex-col gap-2 p-4">
        <div className="flex h-[52px] items-center px-2 text-base font-semibold">
          MyActivity
        </div>
        <Button
          variant="ghost"
          className="h-9 justify-start gap-2 px-2"
          onClick={() => {
            setDrawer(false);
            search();
          }}
        >
          <MagnifyingGlass size={18} />
          Search
          <Kbd className="ml-auto">
            {/Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘ K' : 'Ctrl K'}
          </Kbd>
        </Button>
        <nav aria-label="Planner navigation" className="grid gap-1">
          {destinations.map(({ href, label, Icon }) => (
            <Button
              key={href}
              asChild
              variant="ghost"
              aria-current={pathname === href ? 'page' : undefined}
              className={`h-9 justify-start gap-2 px-2 ${pathname === href || pathname.startsWith(href + '/') ? 'bg-sidebar-accent text-sidebar-accent-foreground' : ''}`}
            >
              <Link
                to={href}
                activeOptions={{ exact: true }}
                onClick={() => setDrawer(false)}
              >
                <Icon size={18} />
                {label}
                {href === '/inbox' && count > 0 && (
                  <span className="ml-auto text-xs tabular-nums text-muted-foreground">
                    {count}
                  </span>
                )}
              </Link>
            </Button>
          ))}
        </nav>
        <SyncStatus />
        <Button
          variant="ghost"
          className="h-9 justify-start gap-2 px-2"
          onClick={() => {
            setDrawer(false);
            setShortcuts(true);
          }}
        >
          <Keyboard size={18} />
          Keyboard shortcuts
        </Button>
        <div className="mt-4 flex items-center justify-between pl-2 text-xs font-medium text-muted-foreground">
          Projects
          <Button
            variant="ghost"
            size="icon"
            aria-label="Add project from navigation"
            onClick={() => {
              setDrawer(false);
              setNewProject(true);
            }}
          >
            <Plus size={16} />
          </Button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {projects
            .filter((project) => !project.archived)
            .map((project) => (
              <ProjectRailLink
                key={project.id}
                project={project}
                surface={surface}
                onClick={() => setDrawer(false)}
                selected={
                  pathname === '/projects/' + encodeURIComponent(project.id)
                }
              />
            ))}
        </div>
        <Button
          variant="ghost"
          className="h-11 justify-start gap-2 px-2"
          asChild
        >
          <Link to="/calendar" search={{ date: dayKey(), view: 'week' }}>
            <CalendarDays size={18} />
            Calendar (legacy)
          </Link>
        </Button>
        <Button
          variant="ghost"
          className="h-11 justify-start gap-2 px-2"
          aria-current={pathname === '/account' ? 'page' : undefined}
          asChild
        >
          <Link to="/account" onClick={() => setDrawer(false)}>
            <Settings2 size={18} />
            Settings
          </Link>
        </Button>
      </div>
    );
  }
  return (
    <div className="planner-viewport flex bg-background">
      <a
        href="#planner-content"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:rounded focus:bg-background focus:p-3"
        onClick={(event) => {
          event.preventDefault();
          scrollRef.current?.focus();
        }}
      >
        Skip to content
      </a>
      <aside className="hidden w-[232px] shrink-0 border-r border-sidebar-border bg-sidebar min-[1100px]:block">
        {navigation('rail')}
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex min-h-[52px] shrink-0 items-center justify-between border-b border-border px-4 pt-[env(safe-area-inset-top)] min-[1100px]:hidden">
          <Dialog open={drawer} onOpenChange={setDrawer}>
            <DialogPrimitive.Trigger asChild>
              <Button variant="ghost" size="icon" aria-label="Navigation">
                <PanelLeftOpen size={20} />
              </Button>
            </DialogPrimitive.Trigger>
            <DialogContent
              showCloseButton={false}
              className="left-0 top-0 h-dvh max-h-dvh w-[264px] max-w-[85vw] translate-x-0 translate-y-0 rounded-none border-0 bg-sidebar p-0"
            >
              <DialogTitle className="sr-only">Navigation</DialogTitle>
              <DialogDescription className="sr-only">
                Choose a destination in your planner.
              </DialogDescription>
              {navigation('drawer')}
            </DialogContent>
          </Dialog>
          <div className="flex gap-1">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Search"
              onClick={search}
            >
              <MagnifyingGlass size={20} />
            </Button>
            <Button variant="ghost" size="icon" asChild>
              <Link to="/account" aria-label="Settings">
                <Settings2 size={20} />
              </Link>
            </Button>
          </div>
        </div>
        <div
          id="planner-content"
          data-scroll-restoration-id="planner-content"
          ref={scrollRef}
          tabIndex={-1}
          className="planner-viewport__scroll flex-1 outline-none"
        >
          {children}
        </div>
        {!pathname.startsWith('/notes/') && (
          <nav
            aria-label="Mobile planner navigation"
            className="grid shrink-0 grid-cols-5 border-t border-sidebar-border bg-sidebar pb-[env(safe-area-inset-bottom)] min-[768px]:hidden"
          >
            {destinations.map(({ href, label, Icon }) => (
              <Button
                key={href}
                asChild
                variant="ghost"
                aria-current={pathname === href ? 'page' : undefined}
                className={`h-14 flex-col gap-0.5 rounded-none text-[11px] ${pathname === href ? 'text-primary-text' : 'text-muted-foreground'}`}
              >
                <Link to={href} activeOptions={{ exact: true }}>
                  <Icon size={20} />
                  {label}
                </Link>
              </Button>
            ))}
          </nav>
        )}
      </div>
      <ShortcutsDialog open={shortcuts} onOpenChange={setShortcuts} />
      {newProject && (
        <ProjectEditor project={{}} onClose={() => setNewProject(false)} />
      )}
    </div>
  );
}

function ProjectRailLink({
  project,
  onClick,
  surface,
  selected,
}: {
  project: Project;
  onClick: () => void;
  surface: string;
  selected: boolean;
}) {
  const { setNodeRef, isOver, active } = useDroppable({
    id: `planner-${surface}-project:${project.id}`,
    data: { kind: 'project', projectId: project.id },
  });
  const highlighted = isOver && active?.data.current?.kind === 'task';
  return (
    <Button
      variant="ghost"
      asChild
      className={`h-9 w-full justify-start px-2 text-sm font-normal ${highlighted || selected ? 'bg-sidebar-accent text-sidebar-accent-foreground' : ''}`}
    >
      <Link
        to="/projects/$projectId"
        params={{ projectId: project.id }}
        onClick={onClick}
        ref={setNodeRef}
        aria-current={selected ? 'page' : undefined}
      >
        <span
          aria-hidden="true"
          className={`size-2 shrink-0 rounded-full ${projectFill[project.color]}`}
        />
        <span className="truncate">{project.name}</span>
      </Link>
    </Button>
  );
}
