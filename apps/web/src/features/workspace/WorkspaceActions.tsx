import { CopyTaskMenuItems } from '@/src/components/CopyTaskMenuItems';
import { Button } from '@/src/components/ui/button';
import * as Dropdown from '@/src/components/ui/dropdown-menu';
import {
  CircleCheckIcon,
  CircleHelp,
  Copy,
  Heading,
  MagnifyingGlass,
  MoreHorizontal,
  Plus,
  UserRound,
} from '@/src/components/ui/icons';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/src/components/ui/tooltip';
import type { Task } from '@myactivity/shared/domain';
import { useRef, type MouseEventHandler, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { useWorkspaceNavigation } from './navigation';
import { useWorkspaceCommands } from './WorkspaceCommands';
import { useWorkspaceSession } from './WorkspaceSession';
import { workspaceActionColumns } from './workspace-styles';

const actionClass =
  'text-foreground hover:bg-sidebar-accent/70 aria-expanded:bg-sidebar-accent';

export function WorkspaceActionBar({
  onAdd,
  editing,
  moveAction,
  deleteAction,
  selectionMode,
  children,
}: {
  onAdd?: MouseEventHandler<HTMLButtonElement>;
  editing?: boolean;
  selectionMode?: boolean;
  moveAction?: ReactNode;
  deleteAction?: ReactNode;
  children?: ReactNode;
}) {
  const openCommands = useWorkspaceCommands();
  const addAction = !editing && onAdd;
  const columns = selectionMode
    ? 'w-full grid-cols-3'
    : addAction && deleteAction
      ? 'w-full grid-cols-[minmax(0,1fr)_minmax(0,1fr)_4.75rem_2rem]'
      : addAction || deleteAction
        ? workspaceActionColumns
        : 'w-fit grid-flow-col auto-cols-max';
  return (
    <section
      className={`fixed inset-e-0 start-(--workspace-rail-offset) bottom-0 z-20 flex h-(--workspace-action-height) items-center px-3 transition-[inset-inline-start,background-color] duration-panel ease-out motion-reduce:transition-none desktop:pointer-events-none desktop:px-4 ${editing ? '[--workspace-action-surface:var(--workspace-action-editing-background)]' : '[--workspace-action-surface:var(--workspace-action-background)]'} ${selectionMode ? 'mobile-layout:h-(--workspace-mobile-navigation-height) mobile-layout:border-t mobile-layout:border-sidebar-border mobile-layout:bg-(--workspace-action-surface) mobile-layout:pb-[env(safe-area-inset-bottom)]' : 'mobile-layout:hidden'}`}
      aria-label={selectionMode ? 'Selection actions' : 'Workspace actions'}
      data-workspace-actions
      data-task-selection-actions={selectionMode || undefined}
    >
      <div
        className={`mx-auto grid max-w-(--workspace-action-content-width) items-center gap-1 mobile-layout:h-full desktop:workspace-action-dock desktop:pointer-events-auto ${columns}`}
      >
        <TooltipProvider delayDuration={300}>
          {addAction ? (
            <Button
              key="add-task"
              data-task-capture-trigger
              className="h-8 w-full gap-2"
              onClick={addAction}
            >
              <Plus className="size-4.5" aria-hidden="true" />
              Add task
            </Button>
          ) : (
            deleteAction
          )}
          {moveAction ?? (
            <Button
              variant="ghost"
              className={`h-8 w-full ${actionClass}`}
              aria-haspopup="dialog"
              aria-keyshortcuts="Control+K Meta+K"
              onClick={openCommands}
            >
              <MagnifyingGlass className="size-4.5" aria-hidden="true" />
              Quick Find
            </Button>
          )}
          {addAction && deleteAction}
          {children}
        </TooltipProvider>
      </div>
    </section>
  );
}

export function WorkspacePageOptions({
  copyTasks,
  mobile,
  onDuplicate,
  onShortcuts,
  bottom = !mobile,
  onAddHeading,
  onSelectTasks,
}: {
  copyTasks?: Task[];
  mobile: boolean;
  onDuplicate?: () => void;
  onShortcuts?: (trigger: HTMLElement) => void;
  bottom?: boolean;
  onAddHeading?: (trigger: HTMLElement) => void;
  onSelectTasks?: () => void;
}) {
  const navigateTo = useNavigate();
  const { view } = useWorkspaceNavigation();
  const { hideCompleted } = useWorkspaceSession();
  const trigger = useRef<HTMLButtonElement>(null);
  const afterClose = useRef<((trigger: HTMLElement) => void) | undefined>(
    undefined,
  );
  const label = mobile && bottom ? 'More task options' : 'More page options';
  const menuTrigger = (
    <Dropdown.DropdownMenuTrigger asChild>
      <Button
        ref={trigger}
        variant="ghost"
        size={mobile ? 'icon' : 'icon-sm'}
        className={
          mobile && !bottom
            ? 'size-9 rounded-lg border border-border/60 bg-secondary/50 text-muted-foreground hover:bg-accent hover:text-foreground max-[350px]:size-8'
            : mobile
              ? `h-8 w-full ${actionClass}`
              : actionClass
        }
        aria-label={label}
        title={mobile ? 'More page options' : undefined}
      >
        <MoreHorizontal className={mobile ? 'size-[19px]' : 'size-4.5'} />
      </Button>
    </Dropdown.DropdownMenuTrigger>
  );
  return (
    <Dropdown.DropdownMenu>
      {mobile ? (
        menuTrigger
      ) : (
        <Tooltip>
          <TooltipTrigger asChild>{menuTrigger}</TooltipTrigger>
          <TooltipContent side="top">{label}</TooltipContent>
        </Tooltip>
      )}
      <Dropdown.DropdownMenuContent
        className="min-w-44"
        aria-label="Page options"
        side={bottom ? 'top' : 'bottom'}
        align={mobile ? 'end' : 'center'}
        sideOffset={7}
        onCloseAutoFocus={(event) => {
          const action = afterClose.current;
          afterClose.current = undefined;
          if (!action || !trigger.current) return;
          event.preventDefault();
          action(trigger.current);
        }}
      >
        {onAddHeading && (
          <Dropdown.DropdownMenuItem
            onSelect={() => {
              afterClose.current = onAddHeading;
            }}
          >
            <Heading />
            Add heading
          </Dropdown.DropdownMenuItem>
        )}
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
        {copyTasks && (
          <CopyTaskMenuItems
            compact
            tasks={copyTasks}
            hideCompletedSubtasks={hideCompleted && view !== 'logbook'}
          />
        )}
        {copyTasks && (onShortcuts || mobile) && (
          <Dropdown.DropdownMenuSeparator />
        )}
        {onShortcuts && (
          <Dropdown.DropdownMenuItem
            aria-haspopup="dialog"
            onSelect={() => {
              afterClose.current = onShortcuts;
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
