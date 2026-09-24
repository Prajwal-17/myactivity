import { dayKey } from '@/src/lib/dates';
import { projectText } from '@/src/lib/project-colors';
import { useStore } from '@/src/store';
import type { Project } from '@/src/types';
import {
  Archive,
  CalendarCheck,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FolderKanban,
  Hash,
  Inbox,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  UserRound,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Logo } from './Auth';
import { TaskDestination } from './TaskDestination';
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

export function Navigation({
  collapsed,
  mobile,
  onCollapse,
  onAdd,
  onSearch,
  onProject,
}: {
  collapsed: boolean;
  mobile: boolean;
  onCollapse: () => void;
  onAdd: () => void;
  onSearch: () => void;
  onProject: (project?: Project) => void;
}) {
  const {
    projects: allProjects,
    tasks,
    view,
    setView,
    busy,
    user,
    logout,
  } = useStore();
  const [archived, setArchived] = useState(false);
  const projects = allProjects.filter((p) => !!p.archived === archived);
  const [page, setPage] = useState(0);
  const [pageOverrideView, setPageOverrideView] = useState<string | null>(null);
  const [capacity, setCapacity] = useState(6);
  const projectRegion = useRef<HTMLDivElement>(null);
  const compact = collapsed && !mobile;
  useEffect(() => {
    const element = projectRegion.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) =>
      setCapacity(
        Math.max(1, Math.floor((entry.contentRect.height - 38) / 42)),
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
      className={`sidebar-body p-[22px_12px_16px] flex flex-col min-h-[0] h-[100dvh] [&_>_*]:shrink-[0] overflow-hidden gap-[0] [&_>_.sidebar-projects]:[flex:1_1_0] [&_>_.sidebar-projects]:min-h-[0] [&_>_.sidebar-projects]:relative [&_>_.sidebar-projects]:overflow-hidden [@media(max-height:_600px)]:pt-[12px] [@media(max-height:_600px)]:pb-[8px] ${compact ? 'sidebar-compact px-[10px] [&_.sidebar-top]:justify-center [&_.sidebar-top]:p-[0_0_24px] [&_.sidebar-add]:justify-center [&_.sidebar-add]:pl-[0] [&_.sidebar-add]:pr-[0] [&_.search-trigger]:justify-center [&_.search-trigger]:pl-[0] [&_.search-trigger]:pr-[0] [&_.nav-item]:justify-center [&_.nav-item]:pl-[0] [&_.nav-item]:pr-[0] [&_.projects-heading]:p-[25px_0_8px] [&_.projects-heading]:justify-center [&_.project-pages_button]:w-[22px] [@media(max-height:_600px)]:[&_.sidebar-top]:min-h-[36px] [@media(max-height:_600px)]:[&_.sidebar-top]:pb-[8px] [@media(max-height:_600px)]:[&_.projects-heading]:pt-[10px]' : '[@media(min-width:_1500px)]:px-[20px]'}`}
    >
      <div className="sidebar-top p-[0_6px_24px] flex items-center justify-between min-h-[54px] [&_.brand-small]:text-[21px] [@media(max-height:_600px)]:min-h-[36px] [@media(max-height:_600px)]:pb-[8px]">
        {!compact && <Logo small />}
        {!mobile && (
          <Button
            variant="ghost"
            size="icon"
            className="sidebar-collapse w-[28px] h-[28px] text-muted-foreground"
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
      <Button
        className="sidebar-add w-full h-[40px] [justify-content:flex-start] p-[0_12px] bg-[var(--muted)] text-[color:var(--secondary-foreground)] text-[14px] font-[550] [&:hover]:bg-[var(--secondary)] [&_svg]:text-[color:var(--primary-text)] [&_span]:flex-1 [&_span]:[text-align:left] [&_[data-slot=kbd]]:bg-[var(--accent)] [&_[data-slot=kbd]]:text-muted-foreground [&_[data-slot=kbd]]:text-[11px] [&_[data-slot=kbd]]:border-0 rounded-[8px]"
        onClick={onAdd}
        title="Add task"
        aria-label={compact ? 'Add task' : undefined}
      >
        <Plus size={18} />
        {!compact && (
          <>
            <span>Add task</span>
            <Kbd>Q</Kbd>
          </>
        )}
      </Button>
      <Button
        variant="ghost"
        className="search-trigger flex items-center gap-[10px] p-[0_12px] m-[8px_0_18px] w-full h-[40px] bg-[var(--muted)] text-muted-foreground text-[14px] [justify-content:flex-start] [&:hover]:bg-[var(--secondary)] [&:hover]:text-foreground [&_span]:flex-1 [&_span]:[text-align:left] [&_[data-slot=kbd]]:text-[11px] [@media(max-height:_600px)]:mb-[6px]"
        onClick={onSearch}
        title="Search tasks"
        aria-label={compact ? 'Search tasks' : undefined}
      >
        <Search size={17} />
        {!compact && (
          <>
            <span>Search</span>
            <Kbd>⌘ K</Kbd>
          </>
        )}
      </Button>
      <nav className="main-nav flex flex-col gap-[2px]" aria-label="Task lists">
        {(
          [
            { id: 'inbox', name: 'Inbox', icon: Inbox, count: count(null) },
            {
              id: 'today',
              name: 'Today',
              icon: CalendarCheck,
              count: active.filter(
                (t) =>
                  t.date &&
                  t.date <= dayKey() &&
                  !allProjects.find((p) => p.id === t.projectId)?.archived,
              ).length,
            },
            {
              id: 'upcoming',
              name: 'Upcoming',
              icon: CalendarDays,
              count: active.filter(
                (t) =>
                  t.date &&
                  t.date > dayKey() &&
                  !allProjects.find((p) => p.id === t.projectId)?.archived,
              ).length,
            },
          ] as const
        ).map((item) => (
          <TaskDestination
            key={item.id}
            id={item.id}
            projectId={null}
            enabled={item.id === 'inbox'}
          >
            <Button
              variant="ghost"
              className={`nav-item flex items-center gap-[11px] min-h-[40px] h-[40px] w-full p-[7px_11px] [justify-content:flex-start] [text-align:left] rounded-[8px] text-[color:var(--sidebar-foreground)] text-[14px] font-[450] [&_>_span:first-of-type]:flex-1 [&_>_span:first-of-type]:overflow-hidden [&_>_span:first-of-type]:text-ellipsis [&_>_span:first-of-type]:whitespace-nowrap [&.active]:bg-[var(--primary-soft)] [&.active]:text-[color:var(--primary-text)] [&.active]:font-[600] ${view === item.id ? 'active [&_.nav-count]:text-[color:var(--primary-text)]' : ''}`}
              onClick={() => setView(item.id)}
              aria-current={view === item.id ? 'page' : undefined}
              aria-label={compact ? item.name : undefined}
              title={item.name}
            >
              <item.icon size={18} />
              {!compact && (
                <>
                  <span>{item.name}</span>
                  <span className="nav-count text-[12px] text-[color:var(--subtle-foreground)] [font-variant-numeric:tabular-nums]">
                    {item.count || ''}
                  </span>
                </>
              )}
            </Button>
          </TaskDestination>
        ))}
      </nav>
      <div className="projects-heading [&_button:first-child]:px-0 flex items-center justify-between p-[25px_8px_8px_9px] text-[11px] font-medium uppercase tracking-[0.09em] text-muted-foreground [&_.icon-button]:h-[28px] [&_.icon-button]:w-[28px] [&_button:last-child]:w-[28px] [&_button]:h-[28px] [@media(max-height:_600px)]:pt-[10px]">
        {!compact && (
          <Button
            variant="ghost"
            size="sm"
            className="h-[28px] gap-[7px] p-0 text-[11px] font-medium uppercase tracking-[0.09em] text-muted-foreground [&:hover]:bg-transparent [&:hover]:text-foreground"
            onClick={() => setArchived(!archived)}
          >
            {archived ? <Archive size={13} /> : <FolderKanban size={14} />}
            {archived ? 'Archived' : 'Projects'}
          </Button>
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
              <TaskDestination
                key={project.id}
                id={project.id}
                projectId={project.id}
                className={`project-nav-row [&.active_.nav-item]:bg-[var(--primary-soft)] [&.active_.nav-item]:text-[color:var(--primary-text)] relative rounded-[8px] [&:hover_.project-edit]:flex [&:focus-within_.project-edit]:flex [&:hover_.nav-count]:[visibility:visible] [&:focus-within_.nav-count]:[visibility:visible] [&.active_.project-edit]:bg-[var(--primary-soft)] [&:hover_.nav-count]:opacity-[1] [&:hover_.nav-count]:text-foreground [&:focus-within_.nav-count]:opacity-[1] [&:focus-within_.nav-count]:text-foreground ${view === `project:${project.id}` ? 'active [&_.nav-count]:text-[color:var(--primary-text)]' : ''}`}
              >
                <Button
                  variant="ghost"
                  className="nav-item flex items-center gap-[11px] min-h-[40px] h-[40px] w-full p-[7px_11px] [justify-content:flex-start] [text-align:left] rounded-[8px] text-[color:var(--sidebar-foreground)] text-[14px] font-[450] [&_>_span:first-of-type]:flex-1 [&_>_span:first-of-type]:overflow-hidden [&_>_span:first-of-type]:text-ellipsis [&_>_span:first-of-type]:whitespace-nowrap [&.active]:bg-[var(--primary-soft)] [&.active]:text-[color:var(--primary-text)] [&.active]:font-[600]"
                  onClick={() => setView(`project:${project.id}`)}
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
                      <span className="nav-count text-[12px] text-[color:var(--subtle-foreground)] [font-variant-numeric:tabular-nums]">
                        {count(project.id) || ''}
                      </span>
                    </>
                  )}
                </Button>
              </TaskDestination>
            ))}
          {!projects.length && !compact && (
            <Button
              variant="ghost"
              className="empty-projects block [text-align:left] h-[auto] [white-space:normal] p-[10px_13px] text-[11px] leading-[1.8] text-muted-foreground [&_span]:flex [&_span]:gap-[6px] [&_span]:items-center [&_span]:text-[color:var(--primary-text)] [&_span]:mt-[3px]"
              onClick={() => onProject()}
            >
              Create a project
            </Button>
          )}
        </nav>
        {pages > 1 && (
          <div className="project-pages flex items-center justify-between h-[32px] text-[color:var(--subtle-foreground)] text-[10px] [&_button]:w-[26px] [&_button]:h-[28px]">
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
      <div className="sidebar-account mt-3 border-t border-border pt-3">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              className={`w-full justify-start gap-2.5 overflow-hidden rounded-lg text-[13px] text-[color:var(--sidebar-foreground)] hover:text-foreground ${compact ? 'h-11 justify-center px-0' : 'h-10 px-2'}`}
              aria-label="Account"
              title={compact ? 'Account' : undefined}
            >
              <UserRound size={19} />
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
              disabled={busy}
              onSelect={() => void logout()}
              className="text-[14px]"
            >
              <LogOut size={16} /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
