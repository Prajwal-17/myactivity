import { Fragment, useRef, useState } from 'react';
import { toast } from 'sonner';
import { ProjectMoveDialog } from '@/src/components/ProjectMoveDialog';
import { useOpenTaskSchedule } from '@/src/components/TaskSchedule';
import {
  copyTasks,
  duplicateTasks,
  updateTasks,
} from '@/src/components/task-actions';
import { removeTasksWithUndo } from '@/src/components/task-removal';
import { Button } from '@/src/components/ui/button';
import * as Dropdown from '@/src/components/ui/dropdown-menu';
import {
  ArrowCounterClockwise,
  ArrowRight,
  CalendarDays,
  Check,
  Copy,
  Link,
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
import { WorkspaceActionBar } from './WorkspaceActions';

export function useSelectedTaskActions(
  tasks: Task[],
  selectAll: () => void,
  listKey: string,
) {
  const openSchedule = useOpenTaskSchedule();
  const [moveRequest, setMoveRequest] = useState<{
    tasks: Task[];
    anchor: HTMLElement;
    listKey: string;
  } | null>(null);
  if (moveRequest && moveRequest.listKey !== listKey) setMoveRequest(null);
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
    if (!disabled) setMoveRequest({ tasks, anchor, listKey });
  }

  const reopen = tasks.every((task) => task.done);
  async function complete() {
    const { user, tasks: current } = useStore.getState();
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
    const label = changed.size === 1 ? 'Task' : `${changed.size} tasks`;
    toast(reopen ? `${label} reopened` : `${label} completed`, {
      action: {
        label: 'Undo',
        onClick: () => {
          if (useStore.getState().user?.id !== user?.id) return;
          void updateTasks(affected, (task) => {
            const previous = changed.get(task.id);
            return previous &&
              task.done === done &&
              task.completedAt === completedAt
              ? {
                  ...task,
                  done: previous.done,
                  completedAt: previous.completedAt,
                }
              : task;
          });
        },
      },
    });
  }

  const actions: RowMenuActions = [
    [
      {
        label: 'When…',
        icon: CalendarDays,
        run: (anchor) => openSchedule(tasks, anchor),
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
        label: 'Copy as Markdown',
        icon: Copy,
        run: () => void copyTasks(tasks, 'text'),
        disabled,
      },
      {
        label: tasks.length === 1 ? 'Copy link' : 'Copy links',
        icon: Link,
        run: () => void copyTasks(tasks, 'link'),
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
    moveRequest: moveRequest?.listKey === listKey ? moveRequest : null,
    closeMove,
  };
}

type SelectionActions = ReturnType<typeof useSelectedTaskActions>;

export function SelectedTaskMoveDialog({
  request,
  onClose,
}: {
  request: NonNullable<SelectionActions['moveRequest']>;
  onClose: () => void;
}) {
  const { tasks, anchor } = request;
  const first = tasks[0];
  const value = tasks.every((task) => task.projectId === first.projectId)
    ? first.projectId
    : undefined;
  return (
    <ProjectMoveDialog
      open
      count={tasks.length}
      value={value}
      date={tasks.find((task) => task.date)?.date ?? ''}
      onClose={onClose}
      onRestoreFocus={() => {
        const heading = document.querySelector<HTMLElement>(
          '.workspace-content h1',
        );
        (anchor.isConnected ? anchor : heading)?.focus({ preventScroll: true });
      }}
      onSelect={async (projectId) => {
        const { projects } = useStore.getState();
        if (
          projectId &&
          !projects.some(
            (project) => project.id === projectId && !project.archived,
          )
        ) {
          if (projectId !== value) toast.error('This project is unavailable.');
          return;
        }
        const ids = new Set(tasks.map((task) => task.id));
        if (
          await updateTasks(ids, (task) => ({
            ...task,
            projectId,
            ...(!projectId && { date: null, time: null }),
          }))
        ) {
          toast.success(
            tasks.length === 1 ? 'Task moved' : `${tasks.length} tasks moved`,
          );
        }
      }}
    />
  );
}

export function SelectedTaskActionBar({
  selection,
}: {
  selection: SelectionActions;
}) {
  const more = useRef<HTMLButtonElement>(null);
  const nextAction = useRef<((anchor: HTMLElement) => void) | null>(null);
  const buttonClass =
    'h-full w-full text-foreground hover:bg-sidebar-accent max-[760px]:h-11';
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
          <TooltipContent side="top">Move to Trash</TooltipContent>
        </Tooltip>
      }
      moveAction={
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              className={buttonClass}
              aria-label="Move selected tasks"
              aria-haspopup="dialog"
              disabled={selection.disabled}
              onClick={(event) => selection.move(event.currentTarget)}
            >
              <ArrowRight className="size-4.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top">Move</TooltipContent>
        </Tooltip>
      }
    >
      <Dropdown.DropdownMenu>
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
