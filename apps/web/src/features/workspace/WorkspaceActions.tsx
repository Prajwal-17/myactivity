import { CopyTaskMenuItems } from '@/src/components/CopyTaskMenuItems';
import { Button } from '@/src/components/ui/button';
import * as Dropdown from '@/src/components/ui/dropdown-menu';
import {
  Archive,
  CircleCheckIcon,
  CircleHelp,
  Copy,
  MagnifyingGlass,
  MoreHorizontal,
  Plus,
  SquareCheck,
  UserRound,
} from '@/src/components/ui/icons';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/src/components/ui/tooltip';
import { useStore } from '@/src/store';
import type { Project, Task } from '@myactivity/shared/domain';
import { useRef, type ReactNode } from 'react';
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
  selectionMode,
  children,
}: {
  onAdd?: () => void;
  editing?: boolean;
  selectionMode?: boolean;
  disableAdd?: boolean;
  moveAction?: ReactNode;
  deleteAction?: ReactNode;
  children: ReactNode;
}) {
  const openCommands = useWorkspaceCommands();
  return (
    <section
      className={`fixed inset-e-0 start-(--workspace-rail-offset) bottom-0 z-20 flex h-(--workspace-action-height) items-center border-t border-sidebar-border px-3 transition-[inset-inline-start,background-color] duration-panel ease-out motion-reduce:transition-none ${editing ? 'bg-(--workspace-action-editing-background)' : 'bg-(--workspace-action-background)'} ${selectionMode ? 'max-[760px]:h-(--workspace-mobile-navigation-height) max-[760px]:pb-[env(safe-area-inset-bottom)]' : ''}`}
      aria-label={selectionMode ? 'Selection actions' : 'Workspace actions'}
      data-workspace-actions
      data-task-selection-actions={selectionMode || undefined}
    >
      <div className="mx-auto grid h-full w-full max-w-(--workspace-action-content-width) grid-cols-3 items-center gap-1">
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
                aria-label="Quick Find"
                aria-haspopup="dialog"
                aria-keyshortcuts="Control+K Meta+K"
                onClick={openCommands}
              >
                <MagnifyingGlass className="size-4.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top">Quick Find</TooltipContent>
          </Tooltip>
        )}
        {children}
      </div>
    </section>
  );
}

export function WorkspacePageOptions({
  copyTasks,
  mobile,
  currentProject,
  onDuplicate,
  onShortcuts,
  bottom = !mobile,
  onSelectTasks,
}: {
  copyTasks: Task[];
  mobile: boolean;
  currentProject?: Project;
  onDuplicate?: () => void;
  onShortcuts?: (trigger: HTMLElement) => void;
  bottom?: boolean;
  onSelectTasks?: () => void;
}) {
  const saveProject = useStore((state) => state.saveProject);
  const navigateTo = useNavigate();
  const { view, navigate } = useWorkspaceNavigation();
  const inArchive = view === 'archived-projects';
  const { hideCompleted, setHideCompleted } = useWorkspaceSession();
  const trigger = useRef<HTMLButtonElement>(null);
  const showShortcutsAfterClose = useRef(false);
  return (
    <Dropdown.DropdownMenu>
      <Dropdown.DropdownMenuTrigger asChild>
        <Button
          ref={trigger}
          variant="ghost"
          size="icon"
          className={
            mobile && !bottom
              ? 'size-9 rounded-lg border border-border/60 bg-secondary/50 text-muted-foreground hover:bg-accent hover:text-foreground max-[350px]:size-8'
              : actionClass
          }
          aria-label={
            mobile && bottom ? 'More task options' : 'More page options'
          }
          title="More page options"
        >
          <MoreHorizontal className={mobile ? 'size-[19px]' : 'size-4.5'} />
        </Button>
      </Dropdown.DropdownMenuTrigger>
      <Dropdown.DropdownMenuContent
        className="min-w-44"
        aria-label="Page options"
        side={bottom ? 'top' : 'bottom'}
        align={mobile ? 'end' : 'center'}
        sideOffset={7}
        onCloseAutoFocus={(event) => {
          if (!showShortcutsAfterClose.current) return;
          showShortcutsAfterClose.current = false;
          if (!onShortcuts || !trigger.current) return;
          // Let the menu release focus before the dialog opens.
          event.preventDefault();
          onShortcuts(trigger.current);
        }}
      >
        {onSelectTasks && (
          <Dropdown.DropdownMenuItem onSelect={onSelectTasks}>
            <CircleCheckIcon />
            Select tasks
          </Dropdown.DropdownMenuItem>
        )}
        {onDuplicate && (
          <>
            <Dropdown.DropdownMenuItem onSelect={onDuplicate}>
              <Copy />
              Duplicate task
            </Dropdown.DropdownMenuItem>
            <Dropdown.DropdownMenuSeparator />
          </>
        )}
        {view !== 'logbook' && view !== 'trash' && !inArchive && (
          <>
            <Dropdown.DropdownMenuCheckboxItem
              className="ps-1.5 pe-6.5 [&>span:first-child]:start-auto [&>span:first-child]:end-1.5"
              checked={hideCompleted}
              onCheckedChange={(checked) => setHideCompleted(checked === true)}
            >
              <SquareCheck className="text-muted-foreground" />
              <span className="flex-1">Hide completed</span>
            </Dropdown.DropdownMenuCheckboxItem>
            <Dropdown.DropdownMenuSeparator />
          </>
        )}
        {!inArchive && (
          <CopyTaskMenuItems
            tasks={copyTasks}
            hideCompletedSubtasks={hideCompleted && view !== 'logbook'}
          />
        )}
        {currentProject && (
          <>
            <Dropdown.DropdownMenuSeparator />
            <Dropdown.DropdownMenuItem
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
              <Archive />
              {currentProject.archived ? 'Restore project' : 'Archive project'}
            </Dropdown.DropdownMenuItem>
          </>
        )}
        {!inArchive && (onShortcuts || mobile) && (
          <Dropdown.DropdownMenuSeparator />
        )}
        {onShortcuts && (
          <Dropdown.DropdownMenuItem
            aria-haspopup="dialog"
            onSelect={() => {
              showShortcutsAfterClose.current = true;
            }}
          >
            <CircleHelp />
            Keyboard shortcuts
          </Dropdown.DropdownMenuItem>
        )}
        {mobile && (
          <Dropdown.DropdownMenuItem onSelect={() => navigateTo('/account')}>
            <UserRound />
            Account
          </Dropdown.DropdownMenuItem>
        )}
      </Dropdown.DropdownMenuContent>
    </Dropdown.DropdownMenu>
  );
}
