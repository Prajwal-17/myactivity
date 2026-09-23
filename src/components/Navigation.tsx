import { dayKey } from "@/src/lib/dates";
import { projectText } from "@/src/lib/project-colors";
import { useStore } from "@/src/store";
import type { Project } from "@/src/types";
import {
  Archive,
  CalendarCheck,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Hash,
  Inbox,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  UserRound,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Logo } from "./Auth";
import { TaskDestination } from "./TaskDestination";
import { Button } from "./ui/button";
import { Kbd } from "./ui/kbd";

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
    mode,
    busy,
    syncError,
    user,
    logout,
  } = useStore();
  const [archived, setArchived] = useState(false);
  const projects = allProjects.filter((p) => !!p.archived === archived);
  const [page, setPage] = useState(0);
  const [capacity, setCapacity] = useState(6);
  const projectRegion = useRef<HTMLDivElement>(null);
  const compact = collapsed && !mobile;
  useEffect(() => {
    const element = projectRegion.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) =>
      setCapacity(
        Math.max(1, Math.floor((entry.contentRect.height - 36) / 36)),
      ),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const pages = Math.max(1, Math.ceil(projects.length / capacity));
  const currentPage = Math.min(page, pages - 1);
  useEffect(() => {
    const index = projects.findIndex((p) => view === `project:${p.id}`);
    if (index >= 0) setPage(Math.floor(index / capacity));
  }, [view, capacity, projects.length]);
  const active = tasks.filter((t) => !t.done);
  const count = (id: string | null) =>
    active.filter((t) => t.projectId === id).length;
  return (
    <div
      className={`sidebar-body p-[22px_12px_16px] flex flex-col min-h-[0] h-[100dvh] [&_>_*]:shrink-[0] [@media(min-width:_1500px)]:pl-[20px] [@media(min-width:_1500px)]:pr-[20px] max-[1050px]:pl-[12px] max-[1050px]:pr-[12px] overflow-hidden gap-[0] [&_>_.sidebar-projects]:[flex:1_1_0] [&_>_.sidebar-projects]:min-h-[0] [&_>_.sidebar-projects]:relative [&_>_.sidebar-projects]:overflow-hidden [@media(max-height:_600px)]:pt-[12px] [@media(max-height:_600px)]:pb-[8px] ${compact ? "sidebar-compact p-[22px_10px_16px] [&_.sidebar-top]:justify-center [&_.sidebar-top]:p-[0_0_24px] [&_.sidebar-add]:justify-center [&_.sidebar-add]:pl-[0] [&_.sidebar-add]:pr-[0] [&_.search-trigger]:justify-center [&_.search-trigger]:pl-[0] [&_.search-trigger]:pr-[0] [&_.nav-item]:justify-center [&_.nav-item]:pl-[0] [&_.nav-item]:pr-[0] [&_.projects-heading]:p-[25px_0_8px] [&_.projects-heading]:justify-center [&_.sidebar-status]:justify-center [&_.sidebar-status]:pl-[0] [&_.sidebar-status]:pr-[0] [&_.project-pages_button]:w-[22px] [@media(max-height:_600px)]:[&_.sidebar-top]:min-h-[36px] [@media(max-height:_600px)]:[&_.sidebar-top]:pb-[8px] [@media(max-height:_600px)]:[&_.projects-heading]:pt-[10px] [&_.sidebar-account]:flex-col" : ""}`}
    >
      <div className="sidebar-top p-[0_6px_24px] flex items-center justify-between min-h-[54px] [&_.brand-small]:text-[21px] [@media(max-height:_600px)]:min-h-[36px] [@media(max-height:_600px)]:pb-[8px]">
        {!compact && <Logo small />}
        {!mobile && (
          <Button
            variant="ghost"
            size="icon"
            className="sidebar-collapse w-[28px] h-[28px] text-muted-foreground"
            aria-label={compact ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!compact}
            onClick={onCollapse}
            title={compact ? "Expand sidebar" : "Collapse sidebar"}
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
        className="sidebar-add w-full h-[34px] [justify-content:flex-start] p-[0_12px] bg-primary text-primary-foreground text-[12px] [&:hover]:bg-[var(--primary-hover)] [&_span]:flex-1 [&_span]:[text-align:left] [&_[data-slot=kbd]]:bg-[oklch(1_0_0_/_0.14)] [&_[data-slot=kbd]]:text-primary-foreground [&_[data-slot=kbd]]:text-[10px] [&_[data-slot=kbd]]:border-0 rounded-[7px]"
        onClick={onAdd}
        title="Add task"
        aria-label={compact ? "Add task" : undefined}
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
        className="search-trigger flex items-center gap-[10px] p-[0_12px] m-[5px_0_18px] w-full h-[34px] text-muted-foreground text-[12px] [justify-content:flex-start] [&_span]:flex-1 [&_span]:[text-align:left] [&_[data-slot=kbd]]:text-[10px] [@media(max-height:_600px)]:mb-[6px]"
        onClick={onSearch}
        title="Search tasks"
        aria-label={compact ? "Search tasks" : undefined}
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
            { id: "inbox", name: "Inbox", icon: Inbox, count: count(null) },
            {
              id: "today",
              name: "Today",
              icon: CalendarCheck,
              count: active.filter(
                (t) =>
                  t.date &&
                  t.date <= dayKey() &&
                  !allProjects.find((p) => p.id === t.projectId)?.archived,
              ).length,
            },
            {
              id: "upcoming",
              name: "Upcoming",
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
            enabled={item.id === "inbox"}
          >
            <Button
              variant="ghost"
              className={`nav-item flex items-center gap-[11px] min-h-[34px] h-[34px] w-full p-[6px_11px] [justify-content:flex-start] [text-align:left] rounded-[7px] text-[color:var(--sidebar-foreground)] text-[12px] font-[400] [&_>_span:first-of-type]:flex-1 [&_>_span:first-of-type]:overflow-hidden [&_>_span:first-of-type]:text-ellipsis [&_>_span:first-of-type]:whitespace-nowrap [&.active]:bg-[var(--primary-soft)] [&.active]:text-[color:var(--primary-text)] [&.active]:font-[550] ${view === item.id ? "active [&_.nav-count]:text-[color:var(--primary-text)]" : ""}`}
              onClick={() => setView(item.id)}
              aria-current={view === item.id ? "page" : undefined}
              aria-label={compact ? item.name : undefined}
              title={item.name}
            >
              <item.icon size={18} />
              {!compact && (
                <>
                  <span>{item.name}</span>
                  <span className="nav-count text-[11px] text-[color:var(--subtle-foreground)] [font-variant-numeric:tabular-nums]">
                    {item.count || ""}
                  </span>
                </>
              )}
            </Button>
          </TaskDestination>
        ))}
      </nav>
      <div className="projects-heading [&_button:first-child]:px-0 flex items-center justify-between p-[25px_6px_8px_11px] text-[11px] font-[550] text-muted-foreground [&_.icon-button]:h-[25px] [&_.icon-button]:w-[25px] [&_button:last-child]:w-[25px] [&_button]:h-[25px] [@media(max-height:_600px)]:pt-[10px]">
        {!compact && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setArchived(!archived)}
          >
            <Archive size={13} />
            {archived ? "Archived" : "Projects"}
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
                className={`project-nav-row [&.active_.nav-item]:bg-[var(--primary-soft)] [&.active_.nav-item]:text-[color:var(--primary-text)] relative rounded-[7px] [&_.nav-item]:text-[12px] [&:hover_.project-edit]:flex [&:focus-within_.project-edit]:flex [&:hover_.nav-count]:[visibility:visible] [&:focus-within_.nav-count]:[visibility:visible] [&.active_.project-edit]:bg-[var(--primary-soft)] [&:hover_.nav-count]:opacity-[1] [&:hover_.nav-count]:text-foreground [&:focus-within_.nav-count]:opacity-[1] [&:focus-within_.nav-count]:text-foreground ${view === `project:${project.id}` ? "active [&_.nav-count]:text-[color:var(--primary-text)]" : ""}`}
              >
                <Button
                  variant="ghost"
                  className="nav-item flex items-center gap-[11px] min-h-[34px] h-[34px] w-full p-[6px_11px] [justify-content:flex-start] [text-align:left] rounded-[7px] text-[color:var(--sidebar-foreground)] text-[12px] font-[400] [&_>_span:first-of-type]:flex-1 [&_>_span:first-of-type]:overflow-hidden [&_>_span:first-of-type]:text-ellipsis [&_>_span:first-of-type]:whitespace-nowrap [&.active]:bg-[var(--primary-soft)] [&.active]:text-[color:var(--primary-text)] [&.active]:font-[550]"
                  onClick={() => setView(`project:${project.id}`)}
                  aria-current={
                    view === `project:${project.id}` ? "page" : undefined
                  }
                  aria-label={compact ? project.name : undefined}
                  title={project.name}
                >
                  <Hash
                    size={16}
                    className={`${projectText[project.color as keyof typeof projectText] || ""}`}
                  />
                  {!compact && (
                    <>
                      <span>{project.name}</span>
                      <span className="nav-count text-[11px] text-[color:var(--subtle-foreground)] [font-variant-numeric:tabular-nums]">
                        {count(project.id) || ""}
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
              onClick={() => setPage(currentPage - 1)}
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
              onClick={() => setPage(currentPage + 1)}
            >
              <ChevronRight size={15} />
            </Button>
          </div>
        )}
      </div>
      <div className="sidebar-account flex items-center gap-[9px] m-[12px_0_0] p-[9px_4px] [border-top:1px_solid_var(--border)] text-[12px] min-w-0 [&_>_span]:overflow-hidden [&_>_span]:text-ellipsis [&_>_span]:whitespace-nowrap [&_>_span]:flex-1 [&_>_svg]:shrink-[0] [&_>_svg]:text-muted-foreground">
        <UserRound size={18} />
        {!compact && (
          <span title={user?.email}>{user?.email || "Demo"}</span>
        )}
        <Button
          variant="ghost"
          size="icon"
          aria-label="Sign out"
          disabled={busy}
          onClick={() => void logout()}
        >
          <LogOut size={15} />
        </Button>
      </div>
      <div
        className={`sidebar-status flex items-center gap-[8px] h-[30px] p-[10px_11px_0] text-[10px] text-[color:var(--subtle-foreground)] pt-[6px] ${syncError ? "sync-error text-[color:var(--destructive-foreground)] [&_svg]:text-[color:var(--destructive-foreground)] [&_.status-dot]:bg-[var(--destructive-foreground)]" : ""}`}
        title={
          syncError ||
          (mode === "demo"
            ? "Demo · all changes saved"
            : "All changes saved")
        }
      >
        <span
          className={`status-dot w-[5px] h-[5px] rounded-[50%] bg-[var(--project-green)] shrink-[0] ${busy ? "status-saving bg-[var(--primary-text)]" : ""}`}
        />
        {!compact && (
          <span>
            {busy
              ? "Saving…"
              : syncError
                ? "Not saved"
                : mode === "demo"
                  ? "Demo"
                  : "All changes saved"}
          </span>
        )}
      </div>
    </div>
  );
}
