import { CopyTaskMenuItems } from '@/src/components/CopyTaskMenuItems';
import { Button } from '@/src/components/ui/button';
import * as Dropdown from '@/src/components/ui/dropdown-menu';
import {
  Archive,
  MagnifyingGlass,
  MoreHorizontal,
  Pencil,
  Plus,
  SquareCheck,
  Trash2,
  UserRound,
} from '@/src/components/ui/icons';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/src/components/ui/tooltip';
import { useStore } from '@/src/store';
import type { Project, Task } from '@myactivity/shared/domain';
import { type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { useWorkspaceNavigation } from './navigation';
import { useWorkspaceCommands } from './WorkspaceCommands';
import { useWorkspaceSession } from './WorkspaceSession';

const actionClass =
  'h-7.5 w-full rounded-md text-foreground hover:bg-sidebar-accent data-[state=open]:bg-sidebar-accent';

export function WorkspaceActionBar({
  onAdd,
  editing,
  disableAdd,
  moveAction,
  deleteAction,
  children,
}: {
  onAdd: () => void;
  editing: boolean;
  disableAdd?: boolean;
  moveAction?: ReactNode;
  deleteAction?: ReactNode;
  children: ReactNode;
}) {
  const openCommands = useWorkspaceCommands();
  return (
    <section
      className={`fixed inset-e-0 start-(--workspace-rail-offset) bottom-0 z-20 flex h-(--workspace-action-height) items-center border-t border-sidebar-border px-3 transition-[inset-inline-start,background-color] duration-panel ease-out motion-reduce:transition-none ${editing ? 'bg-(--workspace-action-editing-background)' : 'bg-(--workspace-action-background)'}`}
      aria-label="Workspace actions"
      data-workspace-actions
    >
      <div className="mx-auto grid w-full max-w-(--workspace-action-content-width) grid-cols-3 gap-1">
        {deleteAction ?? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                className={actionClass}
                aria-label="Add task"
                disabled={disableAdd}
                onClick={onAdd}
              >
                <Plus className="size-4.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top">Add task</TooltipContent>
          </Tooltip>
        )}
        {moveAction ?? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                className={actionClass}
                aria-label="Search and commands"
                onClick={openCommands}
              >
                <MagnifyingGlass className="size-4.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top">Search and commands</TooltipContent>
          </Tooltip>
        )}
        {children}
      </div>
    </section>
  );
}

function MenuItem({
  children,
  onSelect,
  danger = false,
}: {
  children: ReactNode;
  onSelect: () => void;
  danger?: boolean;
}) {
  return (
    <Dropdown.DropdownMenuItem
      className="menu-item gap-2.5 px-2.5"
      variant={danger ? 'destructive' : 'default'}
      onSelect={onSelect}
    >
      {children}
    </Dropdown.DropdownMenuItem>
  );
}

export function WorkspacePageOptions({
  copyTasks,
  mobile,
  currentProject,
  openProject,
  setDeleteProject,
}: {
  copyTasks: Task[];
  mobile: boolean;
  currentProject?: Project;
  openProject: (project: Project) => void;
  setDeleteProject: (project: Project) => void;
}) {
  const saveProject = useStore((state) => state.saveProject);
  const navigateTo = useNavigate();
  const { view, navigate } = useWorkspaceNavigation();
  const { hideCompleted, setHideCompleted } = useWorkspaceSession();
  return (
    <Dropdown.DropdownMenu>
      <Dropdown.DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={
            mobile
              ? 'size-9 rounded-lg border border-border/60 bg-secondary/50 text-muted-foreground hover:bg-accent hover:text-foreground max-[350px]:size-8'
              : actionClass
          }
          aria-label="More page options"
          title="More page options"
        >
          <MoreHorizontal className={mobile ? 'size-[19px]' : 'size-4.5'} />
        </Button>
      </Dropdown.DropdownMenuTrigger>
      <Dropdown.DropdownMenuContent
        className="w-52"
        aria-label="Page options"
        side={mobile ? 'bottom' : 'top'}
        align={mobile ? 'end' : 'center'}
        sideOffset={7}
      >
        {view !== 'logbook' && view !== 'trash' && (
          <>
            <Dropdown.DropdownMenuCheckboxItem
              className="gap-2.5 pl-2.5 pr-8 [&>span:first-child]:left-auto [&>span:first-child]:right-2.5"
              checked={hideCompleted}
              onCheckedChange={(checked) => setHideCompleted(checked === true)}
            >
              <SquareCheck className="size-4 text-muted-foreground" />
              <span className="flex-1">Hide completed</span>
            </Dropdown.DropdownMenuCheckboxItem>
            <Dropdown.DropdownMenuSeparator />
          </>
        )}
        <CopyTaskMenuItems
          tasks={copyTasks}
          hideCompletedSubtasks={hideCompleted && view !== 'logbook'}
        />
        {currentProject && (
          <>
            <Dropdown.DropdownMenuSeparator />
            <MenuItem onSelect={() => openProject(currentProject)}>
              <Pencil className="size-4" />
              Edit project
            </MenuItem>
            <MenuItem
              onSelect={async () => {
                if (
                  await saveProject({
                    ...currentProject,
                    archived: !currentProject.archived,
                  })
                ) {
                  toast.success(
                    currentProject.archived
                      ? 'Project restored'
                      : 'Project archived',
                  );
                  navigate('inbox');
                }
              }}
            >
              <Archive className="size-4" />
              {currentProject.archived ? 'Restore project' : 'Archive project'}
            </MenuItem>
            <MenuItem danger onSelect={() => setDeleteProject(currentProject)}>
              <Trash2 className="size-4" />
              Delete project
            </MenuItem>
          </>
        )}
        {mobile && (
          <>
            <Dropdown.DropdownMenuSeparator />
            <MenuItem onSelect={() => navigateTo('/account')}>
              <UserRound className="size-4" />
              Account
            </MenuItem>
          </>
        )}
      </Dropdown.DropdownMenuContent>
    </Dropdown.DropdownMenu>
  );
}
