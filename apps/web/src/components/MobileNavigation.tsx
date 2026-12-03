import { Link, useLocation, useNavigate } from 'react-router';
import { useRef, type ReactNode } from 'react';
import {
  Archive,
  Folder,
  List,
  Plus,
  UserRound,
} from '@/src/components/ui/icons';
import { useStore } from '@/src/store';
import { useWorkspaceNavigation } from '@/src/features/workspace/navigation';
import {
  archivedProjectsPath,
  type TaskListView,
  type WorkspaceView,
} from '@/src/features/workspace/routes';
import { taskListGroups, taskLists } from '@/src/features/workspace/task-lists';
import { Button } from './ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';

export function MobileNavigation({
  onAdd,
  hideAdd = false,
  onNavigate,
  moveAction,
  deleteAction,
  moreAction,
}: {
  onAdd: () => void;
  hideAdd?: boolean;
  onNavigate: (view: WorkspaceView) => void;
  moveAction?: ReactNode;
  deleteAction?: ReactNode;
  moreAction?: ReactNode;
}) {
  const navigateTo = useNavigate();
  const projects = useStore((state) => state.projects);
  const startProjectAfterClose = useRef(false);
  const { pathname } = useLocation();
  const { view, startProject } = useWorkspaceNavigation();
  const onTaskPage = pathname !== '/account';
  const inArchive = view === 'archived-projects';
  const inProjects =
    inArchive || view === 'new-project' || pathname.startsWith('/projects/');
  const activeProjects = projects.filter((project) => !project.archived);
  const items = ['today', 'upcoming'] as const;
  const otherGroupActive =
    onTaskPage && !inProjects && !items.some((id) => id === view);
  function listButton(id: TaskListView) {
    const { label, icon: Icon, fill, tone } = taskLists[id];
    return (
      <Button
        key={id}
        variant="ghost"
        aria-current={onTaskPage && view === id ? 'page' : undefined}
        onClick={() => onNavigate(id)}
      >
        <Icon className={`size-[19px] ${tone} ${fill}`} />
        <span>{label}</span>
      </Button>
    );
  }
  return (
    <>
      {!hideAdd && (
        <Button
          className="mobile-fab hidden [@media(max-width:760px)]:fixed [@media(max-width:760px)]:bottom-[calc(72px_+_env(safe-area-inset-bottom))] [@media(max-width:760px)]:right-4 [@media(max-width:760px)]:z-[34] [@media(max-width:760px)]:size-12 [@media(max-width:760px)]:rounded-full [@media(max-width:760px)]:shadow-capture [@media(max-width:760px)]:flex"
          size="icon"
          aria-label="Add task"
          onClick={onAdd}
        >
          <Plus size={23} />
        </Button>
      )}
      <nav
        className="fixed inset-x-0 bottom-0 z-[35] hidden grid-cols-5 border-t border-border bg-sidebar px-1 pb-[max(7px,env(safe-area-inset-bottom))] pt-1.5 [--task-list-icon-cutout:var(--sidebar)] [@media(max-width:760px)]:grid [&_button]:h-12 [&_button]:flex-col [&_button]:gap-1 [&_button]:rounded-md [&_button]:px-1 [&_button]:text-[11px] [&_button]:text-muted-foreground [&_button[aria-current=page]]:bg-sidebar-accent [&_button[aria-current=page]]:text-foreground [&_button[aria-current=page]]:[--task-list-icon-cutout:var(--sidebar-accent)]"
        style={
          moreAction
            ? { gridTemplateColumns: 'repeat(6, minmax(0, 1fr))' }
            : undefined
        }
        aria-label="Mobile navigation"
      >
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              aria-current={otherGroupActive ? 'page' : undefined}
            >
              <List className="size-[19px]" />
              Lists
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            side="top"
            align="start"
            sideOffset={8}
            aria-label="Task lists"
          >
            {taskListGroups.map((group, index) => (
              <div key={group[0]}>
                {index > 0 && <DropdownMenuSeparator />}
                {group.map((id) => {
                  const { label, icon: Icon, fill, tone } = taskLists[id];
                  return (
                    <DropdownMenuItem
                      key={id}
                      aria-current={
                        onTaskPage && view === id ? 'page' : undefined
                      }
                      onSelect={() => onNavigate(id)}
                    >
                      <Icon
                        className={`[--task-list-icon-cutout:var(--popover)] ${tone} ${fill}`}
                      />
                      {label}
                    </DropdownMenuItem>
                  );
                })}
              </div>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        {listButton('today')}
        {moveAction ?? listButton('upcoming')}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              aria-current={inProjects ? 'page' : undefined}
            >
              <Folder className="size-[19px]" />
              <span>Projects</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            side="top"
            align="center"
            sideOffset={8}
            className="max-w-[min(13rem,calc(100vw-2rem))]"
            aria-label="Projects"
            onCloseAutoFocus={(event) => {
              if (!startProjectAfterClose.current) return;
              startProjectAfterClose.current = false;
              event.preventDefault();
              startProject();
            }}
          >
            <DropdownMenuItem
              onSelect={() => {
                startProjectAfterClose.current = true;
              }}
            >
              <Plus /> Add project
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link
                to={archivedProjectsPath}
                aria-current={inArchive ? 'page' : undefined}
              >
                <Archive aria-hidden="true" />
                Archived projects
              </Link>
            </DropdownMenuItem>
            {activeProjects.length > 0 && <DropdownMenuSeparator />}
            {activeProjects.map((project) => (
              <DropdownMenuItem
                key={project.id}
                onSelect={() => onNavigate(`project:${project.id}`)}
              >
                <span className="truncate">{project.name}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        {deleteAction ?? (
          <Button
            variant="ghost"
            aria-current={pathname === '/account' ? 'page' : undefined}
            onClick={() => navigateTo('/account')}
          >
            <UserRound className="size-[19px]" />
            <span>Profile</span>
          </Button>
        )}
        {moreAction}
      </nav>
    </>
  );
}
