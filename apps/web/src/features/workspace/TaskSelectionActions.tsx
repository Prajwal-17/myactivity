import { Fragment, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useOpenTaskSchedule } from '@/src/components/TaskSchedule';
import { duplicateTasks, updateTasks } from '@/src/components/task-actions';
import { copyTasks } from '@/src/features/attachments/task-clipboard';
import { removeTasksWithUndo } from '@/src/components/task-removal';
import {
  ProjectMoveDialog,
  type TaskMoveDestination,
} from '@/src/components/ProjectMoveDialog';
import { Button } from '@/src/components/ui/button';
import * as Dropdown from '@/src/components/ui/dropdown-menu';
import {
  ArrowCounterClockwise,
  ArrowRight,
  CalendarDays,
  Check,
  Copy,
  ListChecks,
  MoreHorizontal,
  Trash2,
} from '@/src/components/ui/icons';
import type { RowMenuActions } from '@/src/components/ui/row-context-menu';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/src/components/ui/tooltip';
import { useStore } from '@/src/store';
import type { Task } from '@myactivity/shared/domain';
import {
  moveToUndatedList,
  undatedTaskList,
} from '@myactivity/shared/domain/task-lists';
import { WorkspaceActionBar } from './WorkspaceActions';

export function useSelectedTaskActions(
  tasks: Task[],
  selectAll: () => void,
  listKey: string,
) {
  const openSchedule = useOpenTaskSchedule();
  const [moveRequest, setMoveRequest] = useState<{
    ids: ReadonlySet<string>;
    listKey: string;
    task: Task | null;
  } | null>(null);
  if (moveRequest && moveRequest.listKey !== listKey) setMoveRequest(null);
  const moveAnchor = useRef<HTMLElement>(null);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const ids = new Set(tasks.map((task) => task.id));
  const noun = tasks.length === 1 ? 'task' : `${tasks.length} tasks`;
  const disabled = !tasks.length || busy;

  async function run(action: () => Promise<unknown>) {
    if (disabled || pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      await action();
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function remove() {
    void run(async () => {
      if (await removeTasksWithUndo(ids)) {
        requestAnimationFrame(() => {
          if (document.activeElement === document.body)
            document
              .querySelector<HTMLElement>('.workspace-content h1')
              ?.focus({ preventScroll: true });
        });
      }
    });
  }

  function move(anchor: HTMLElement) {
    if (disabled) return;
    moveAnchor.current = anchor;
    const first = tasks[0];
    const sameDestination = tasks.every(
      (task) =>
        task.projectId === first.projectId &&
        (task.headingId ?? null) === (first.headingId ?? null) &&
        Boolean(task.date) === Boolean(first.date) &&
        undatedTaskList(task) === undatedTaskList(first),
    );
    setMoveRequest({ ids, listKey, task: sameDestination ? first : null });
  }

  function restoreMoveFocus() {
    const anchor = moveAnchor.current;
    const target =
      anchor?.isConnected && !anchor.matches(':disabled')
        ? anchor
        : document.querySelector<HTMLElement>('.workspace-content h1');
    target?.focus({ preventScroll: true });
  }

  async function moveTo(destination: TaskMoveDestination) {
    if (!moveRequest || moveRequest.listKey !== listKey) return;
    if ('projectId' in destination) {
      const project = useStore
        .getState()
        .projects.find(
          (item) => item.id === destination.projectId && !item.archived,
        );
      if (
        !project ||
        (destination.headingId &&
          !project.headings?.some(
            (heading) => heading.id === destination.headingId,
          ))
      ) {
        toast.error('This destination is unavailable.');
        return;
      }
    }
    await updateTasks(moveRequest.ids, (task) => ({
      ...task,
      ...('projectId' in destination
        ? {
            projectId: destination.projectId,
            headingId: destination.headingId ?? null,
            undatedList: null,
          }
        : { ...moveToUndatedList(destination.list), headingId: null }),
    }));
    if (document.activeElement === document.body) restoreMoveFocus();
  }

  const reopen = tasks.every((task) => task.done);
  async function complete() {
    const { tasks: current } = useStore.getState();
    const done = !reopen;
    const changed = new Map(
      current
        .filter((task) => ids.has(task.id) && task.done !== done)
        .map((task) => [task.id, task]),
    );
    if (!changed.size) return;
    const completedAt = done ? Date.now() : null;
    const affected = new Set(changed.keys());
    if (
      !(await updateTasks(affected, (task) => ({ ...task, done, completedAt })))
    )
      return;
  }

  const actions: RowMenuActions = [
    [
      {
        label: 'When…',
        icon: CalendarDays,
        run: (anchor, menuItemRect) =>
          openSchedule(tasks, anchor, menuItemRect),
        opensPanel: true,
        disabled,
      },
      {
        label: 'Move…',
        icon: ArrowRight,
        run: move,
        opensPanel: true,
        disabled,
      },
    ],
    [
      {
        label: reopen ? 'Mark as open' : 'Mark as complete',
        icon: reopen ? ArrowCounterClockwise : Check,
        run: () => void run(complete),
        disabled,
      },
      {
        label: `Duplicate ${noun}`,
        icon: Copy,
        run: () =>
          void run(() => {
            const current = new Map(
              useStore.getState().tasks.map((task) => [task.id, task]),
            );
            const sources = tasks.flatMap(({ id }) => current.get(id) ?? []);
            return sources.length ? duplicateTasks(sources) : Promise.resolve();
          }),
        disabled,
      },
    ],
    [
      {
        label: tasks.length === 1 ? 'Copy task' : 'Copy selected tasks',
        icon: Copy,
        run: () => void run(() => copyTasks(tasks)),
        disabled,
      },
      { label: 'Select all', icon: ListChecks, run: selectAll },
    ],
    [
      {
        label: 'Move to Trash',
        icon: Trash2,
        run: remove,
        shortcut: 'Delete',
        destructive: true,
        disabled,
      },
    ],
  ];

  function closeMove() {
    setMoveRequest(null);
  }

  return {
    actions,
    disabled,
    remove,
    move,
    moveOpen: moveRequest?.listKey === listKey,
    moveTask: moveRequest?.task ?? null,
    moveCount: moveRequest?.ids.size ?? 0,
    closeMove,
    moveTo,
    restoreMoveFocus,
  };
}

type SelectionActions = ReturnType<typeof useSelectedTaskActions>;

function SelectedTaskMoveMenu({
  selection,
  buttonClass,
  onEscapeKeyDown,
}: {
  selection: SelectionActions;
  buttonClass: string;
  onEscapeKeyDown: (event: KeyboardEvent) => void;
}) {
  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            className={`${buttonClass} aria-expanded:bg-sidebar-accent`}
            aria-label="Move selected tasks"
            aria-haspopup="dialog"
            aria-expanded={selection.moveOpen}
            disabled={selection.disabled}
            onClick={(event) => selection.move(event.currentTarget)}
          >
            <ArrowRight className="size-4.5" />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="top" onEscapeKeyDown={onEscapeKeyDown}>
          Move
        </TooltipContent>
      </Tooltip>
      <ProjectMoveDialog
        open={selection.moveOpen}
        task={selection.moveTask}
        count={selection.moveCount}
        includeArchivedCurrent={false}
        onClose={selection.closeMove}
        onRestoreFocus={selection.restoreMoveFocus}
        onSelect={(destination) => void selection.moveTo(destination)}
      />
    </>
  );
}

export function SelectedTaskActionBar({
  selection,
  onExit,
}: {
  selection: SelectionActions;
  onExit: () => void;
}) {
  const more = useRef<HTMLButtonElement>(null);
  const nextAction = useRef<((anchor: HTMLElement) => void) | null>(null);
  const buttonClass =
    'h-full w-full text-foreground hover:bg-sidebar-accent mobile-layout:h-11';

  function exitOnEscape(event: KeyboardEvent) {
    // Tooltips handle Escape before the workspace shortcut listener.
    if (!event.altKey && !event.shiftKey && !event.metaKey && !event.ctrlKey)
      onExit();
  }

  return (
    <WorkspaceActionBar
      selectionMode
      deleteAction={
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              className={`${buttonClass} hover:text-destructive-foreground`}
              aria-label="Move selected tasks to Trash"
              disabled={selection.disabled}
              onClick={selection.remove}
            >
              <Trash2 className="size-4.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top" onEscapeKeyDown={exitOnEscape}>
            Move to Trash
          </TooltipContent>
        </Tooltip>
      }
      moveAction={
        <SelectedTaskMoveMenu
          selection={selection}
          buttonClass={buttonClass}
          onEscapeKeyDown={exitOnEscape}
        />
      }
    >
      <Dropdown.DropdownMenu>
        <Tooltip>
          <TooltipTrigger asChild>
            <Dropdown.DropdownMenuTrigger asChild>
              <Button
                ref={more}
                variant="ghost"
                className={buttonClass}
                aria-label="Selected task options"
              >
                <MoreHorizontal className="size-4.5" />
              </Button>
            </Dropdown.DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent side="top" onEscapeKeyDown={exitOnEscape}>
            Selected task options
          </TooltipContent>
        </Tooltip>
        <Dropdown.DropdownMenuContent
          aria-labelledby={undefined}
          aria-label="Selected task actions"
          side="top"
          align="center"
          sideOffset={7}
          collisionPadding={8}
          onCloseAutoFocus={() => {
            const action = nextAction.current;
            nextAction.current = null;
            if (more.current) action?.(more.current);
          }}
        >
          {selection.actions.map((group, index) => (
            <Fragment key={group[0].label}>
              {index > 0 && <Dropdown.DropdownMenuSeparator />}
              {group.map((action) => (
                <Dropdown.DropdownMenuItem
                  key={action.label}
                  disabled={action.disabled}
                  variant={action.destructive ? 'destructive' : 'default'}
                  onSelect={() => {
                    if (action.opensPanel) nextAction.current = action.run;
                    else if (more.current) action.run(more.current);
                  }}
                >
                  <action.icon />
                  {action.label}
                </Dropdown.DropdownMenuItem>
              ))}
            </Fragment>
          ))}
        </Dropdown.DropdownMenuContent>
      </Dropdown.DropdownMenu>
    </WorkspaceActionBar>
  );
}
