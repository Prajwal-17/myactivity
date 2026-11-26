import { CopyTaskMenuItems } from '@/src/components/CopyTaskMenuItems';
import { useRouter } from '@tanstack/react-router';
import { Button } from '@/src/components/ui/button';
import * as Dropdown from '@/src/components/ui/dropdown-menu';
import {
  Archive,
  ArrowsInLineVertical,
  ArrowsOutLineVertical,
  Check,
  Columns3,
  Hash,
  Inbox,
  List,
  MoreHorizontal,
  Pencil,
  SquareCheck,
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
import { type ReactNode } from 'react';
import { toast } from 'sonner';
import { useWorkspaceNavigation } from './navigation';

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
  copyTasks: Task[];
  hideCompletedSubtasks: boolean;
  mobile: boolean;
  currentProject: Project | undefined;
  title: string;
  pageLayout: 'list' | 'board';
  setLayout: (layout: 'list' | 'board') => void;
  showSubtaskToggle: boolean;
  subtasksExpanded: boolean;
  setSubtasksExpanded: React.Dispatch<React.SetStateAction<boolean>>;
  hideCompleted: boolean;
  setHideCompleted: (hidden: boolean) => void;
  openProject: (project?: Project) => void;
  setDeleteProject: (project: Project) => void;
};
/* List-view toolbar for Someday and project views (plans/02 §3: the old
 * WorkspaceHeader split into TopBar + ViewToolbar; the list surfaces keep this
 * compact header until the Phase 6 restyle sweep). */
export function WorkspaceHeader({
  copyTasks,
  hideCompletedSubtasks,
  mobile,
  currentProject,
  title,
  pageLayout,
  setLayout,
  showSubtaskToggle,
  subtasksExpanded,
  setSubtasksExpanded,
  hideCompleted,
  setHideCompleted,
  openProject,
  setDeleteProject,
}: HeaderProps) {
  const store = useStore();
  const router = useRouter();
  const { navigate } = useWorkspaceNavigation();
  const ViewIcon = currentProject ? Hash : Inbox;
  return (
    <div className="flex items-center justify-between gap-[16px] pb-6 max-[760px]:gap-[8px] max-[760px]:mb-0 max-[760px]:pb-4">
      <div className="page-title flex min-w-0 items-center gap-[13px] [&_h1]:text-[26px] [&_h1]:font-[650] [&_h1]:leading-[1.3] [&_h1]:tracking-[-0.7px] [&_h1]:[overflow-wrap:anywhere] max-[760px]:gap-1.5 max-[760px]:[&_h1]:text-[25px] max-[760px]:[&_.view-icon]:hidden max-[760px]:[&_>_.view-icon]:hidden max-[350px]:[&_h1]:text-[23px]">
        <span
          className={`view-icon flex text-primary-text ${currentProject ? `${projectText[currentProject.color as keyof typeof projectText] || ''}` : ''}`}
        >
          <ViewIcon size={26} strokeWidth={1.6} />
        </span>
        <h1>{title}</h1>
      </div>
      <div className="page-controls flex shrink-0 items-center gap-2 max-[760px]:gap-1">
        {showSubtaskToggle && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-8 shrink-0 rounded-full text-muted-foreground hover:bg-accent hover:text-foreground max-[760px]:size-9 max-[350px]:size-8"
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
              className="size-8 shrink-0 rounded-full text-muted-foreground hover:bg-accent hover:text-foreground max-[760px]:size-9 max-[350px]:size-8"
              aria-label="More page options"
            >
              <MoreHorizontal size={19} />
            </Button>
          </Dropdown.DropdownMenuTrigger>
          <Dropdown.DropdownMenuContent
            className="w-52 rounded-xl border-border p-1.5 [&_[role^=menuitem]]:min-h-9 [&_[role^=menuitem]]:rounded-md [&_[role^=menuitem]]:text-[13px] max-[760px]:[&_[role^=menuitem]]:min-h-11"
            aria-label="Page options"
            align="end"
            sideOffset={7}
          >
            <Dropdown.DropdownMenuLabel className="px-2.5 pb-1.5 pt-2 text-[11px] font-medium text-muted-foreground">
              Layout
            </Dropdown.DropdownMenuLabel>
            <Dropdown.DropdownMenuRadioGroup
              value={pageLayout}
              onValueChange={(nextLayout) =>
                setLayout(nextLayout as 'list' | 'board')
              }
            >
              {(['list', 'board'] as const).map((value) => {
                const LayoutIcon = value === 'list' ? List : Columns3;
                const label = value === 'list' ? 'List' : 'Kanban';
                return (
                  <Dropdown.DropdownMenuRadioItem
                    key={value}
                    value={value}
                    className="gap-2.5 pl-2.5 pr-2.5 [&>span:first-child]:hidden"
                  >
                    <LayoutIcon className="size-4 text-muted-foreground" />
                    <span className="flex-1">{label}</span>
                    {pageLayout === value && (
                      <Check
                        className="size-4 text-foreground"
                        aria-hidden="true"
                      />
                    )}
                  </Dropdown.DropdownMenuRadioItem>
                );
              })}
            </Dropdown.DropdownMenuRadioGroup>
            <Dropdown.DropdownMenuSeparator className="mx-1 my-1.5" />
            <Dropdown.DropdownMenuCheckboxItem
              className="gap-2.5 pl-2.5 pr-8 [&>span:first-child]:left-auto [&>span:first-child]:right-2.5"
              checked={hideCompleted}
              onCheckedChange={(checked) => setHideCompleted(checked === true)}
            >
              <SquareCheck className="size-4 text-muted-foreground" />
              <span className="flex-1">Hide completed</span>
            </Dropdown.DropdownMenuCheckboxItem>
            <Dropdown.DropdownMenuSeparator />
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
                      navigate('inbox');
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
