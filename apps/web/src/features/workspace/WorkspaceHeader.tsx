import { CopyTaskMenuItems } from '@/src/components/CopyTaskMenuItems';
import { useRouter } from '@tanstack/react-router';
import { Button } from '@/src/components/ui/button';
import * as Dropdown from '@/src/components/ui/dropdown-menu';
import {
  Archive,
  ArrowsInLineVertical,
  ArrowsOutLineVertical,
  Hash,
  Inbox,
  MoreHorizontal,
  Pencil,
  Plus,
  Sun,
  Trash2,
  UserRound,
} from '@/src/components/ui/icons';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/src/components/ui/tooltip';
import { projectText } from '@/src/lib/project-colors';
import { useStore } from '@/src/store';
import { type Project, type Task } from '@myactivity/shared/domain';
import {
  APP_TIME_ZONE,
  dateObject,
  dayKey,
} from '@myactivity/shared/domain/dates';
import { type ReactNode } from 'react';
import { toast } from 'sonner';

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

type HeaderProps = {
  controls: ReactNode;
  onAddTask?: () => void;
  leading?: ReactNode;
  today?: boolean;
  copyTasks: Task[];
  hideCompletedSubtasks: boolean;
  mobile: boolean;
  currentProject: Project | undefined;
  title: string;
  showSubtaskToggle: boolean;
  subtasksExpanded: boolean;
  setSubtasksExpanded: React.Dispatch<React.SetStateAction<boolean>>;
  openProject: (project?: Project) => void;
  setDeleteProject: (project: Project) => void;
};
/* List-view toolbar for Inbox and project views. */
export function WorkspaceHeader({
  controls,
  onAddTask,
  leading,
  today = false,
  copyTasks,
  hideCompletedSubtasks,
  mobile,
  currentProject,
  title,
  showSubtaskToggle,
  subtasksExpanded,
  setSubtasksExpanded,
  openProject,
  setDeleteProject,
}: HeaderProps) {
  const store = useStore();
  const router = useRouter();
  const ViewIcon = today ? Sun : currentProject ? Hash : Inbox;
  return (
    <div className="flex min-h-12 items-center justify-between gap-[16px] border-b border-border pb-4 max-[760px]:gap-[8px] max-[760px]:mb-0 max-[760px]:pb-4">
      <div className="page-title flex min-w-0 items-center gap-2 [&_h1]:text-[18px] [&_h1]:font-semibold [&_h1]:leading-[1.25] [&_h1]:tracking-[-0.3px] [&_h1]:[overflow-wrap:anywhere] max-[760px]:gap-1.5 max-[760px]:[&_h1]:text-[20px] max-[760px]:[&_.view-icon]:hidden max-[760px]:[&_>_.view-icon]:hidden">
        {leading}
        <span
          className={`view-icon flex text-primary-text ${currentProject ? `${projectText[currentProject.color as keyof typeof projectText] || ''}` : ''}`}
        >
          <ViewIcon size={18} strokeWidth={1.6} />
        </span>
        <div className="min-w-0">
          <h1>{title}</h1>
          {!today && !currentProject && (
            <p className="mt-1 text-sm text-muted-foreground">
              Tasks without a project
            </p>
          )}
          {currentProject?.archived && (
            <p className="mt-1 text-sm text-muted-foreground">Archived</p>
          )}
          {today && (
            <p className="mt-1 text-[13px] text-muted-foreground">
              {dateObject(dayKey()).toLocaleDateString('en-US', {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
                timeZone: APP_TIME_ZONE,
              })}
            </p>
          )}
        </div>
      </div>
      <div className="page-controls flex shrink-0 items-center gap-2 max-[760px]:gap-1">
        {onAddTask && (
          <Button
            onClick={onAddTask}
            className="hidden min-[768px]:inline-flex"
          >
            <Plus size={16} /> New task
          </Button>
        )}
        {controls}
        {showSubtaskToggle && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-8 shrink-0 rounded-md text-muted-foreground hover:bg-accent hover:text-foreground max-[760px]:size-9 max-[350px]:size-8"
                aria-label={
                  subtasksExpanded ? 'Collapse subtasks' : 'Expand subtasks'
                }
                aria-pressed={subtasksExpanded}
                onClick={() => setSubtasksExpanded((expanded) => !expanded)}
              >
                {subtasksExpanded ? (
                  <ArrowsInLineVertical size={19} />
                ) : (
                  <ArrowsOutLineVertical size={19} />
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={6}>
              {subtasksExpanded ? 'Collapse subtasks' : 'Expand subtasks'}
            </TooltipContent>
          </Tooltip>
        )}
        <Dropdown.DropdownMenu>
          <Dropdown.DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="size-8 shrink-0 rounded-md text-muted-foreground hover:bg-accent hover:text-foreground max-[760px]:size-9 max-[350px]:size-8"
              aria-label="More page options"
            >
              <MoreHorizontal size={19} />
            </Button>
          </Dropdown.DropdownMenuTrigger>
          <Dropdown.DropdownMenuContent
            className="w-56 min-w-0 rounded-lg border-border p-1 outline-none [&_[role^=menuitem]]:min-h-8 [&_[role^=menuitem]]:rounded-md [&_[role^=menuitem]]:text-[13px] max-[760px]:[&_[role^=menuitem]]:min-h-11"
            aria-label="Page options"
            align="end"
            sideOffset={7}
          >
            <CopyTaskMenuItems
              tasks={copyTasks}
              hideCompletedSubtasks={hideCompletedSubtasks}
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
                      await store.saveProject({
                        ...currentProject,
                        archived: !currentProject.archived,
                      })
                    ) {
                      toast.success(
                        currentProject.archived
                          ? 'Project restored'
                          : 'Project archived',
                      );
                    }
                  }}
                >
                  <Archive className="size-4" />
                  {currentProject.archived
                    ? 'Restore project'
                    : 'Archive project'}
                </MenuItem>
                <MenuItem
                  danger
                  onSelect={() => setDeleteProject(currentProject)}
                >
                  <Trash2 className="size-4" />
                  Delete project
                </MenuItem>
              </>
            )}
            {mobile && (
              <>
                <Dropdown.DropdownMenuSeparator />
                <MenuItem
                  onSelect={() => router.navigate({ href: '/account' })}
                >
                  <UserRound className="size-4" />
                  Account
                </MenuItem>
              </>
            )}
          </Dropdown.DropdownMenuContent>
        </Dropdown.DropdownMenu>
      </div>
    </div>
  );
}
