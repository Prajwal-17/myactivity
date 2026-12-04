import { Fragment, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useOpenTaskSchedule } from '@/src/components/TaskSchedule';
import { duplicateTasks, updateTasks } from '@/src/components/task-actions';
import { copyTasks } from '@/src/features/attachments/task-clipboard';
import { removeTasksWithUndo } from '@/src/components/task-removal';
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
import { ProjectProgressRing } from '@/src/components/ProjectProgressRing';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/src/components/ui/tooltip';
import { useStore } from '@/src/store';
import type { Task } from '@myactivity/shared/domain';
import {
  moveToUndatedList,
  undatedTaskLists,
  type UndatedTaskList,
} from '@myactivity/shared/domain/task-lists';
import { undatedListOptions } from './task-lists';
import { WorkspaceActionBar } from './WorkspaceActions';

type MoveDestination =
  | { kind: UndatedTaskList }
  | { kind: 'project'; id: string };

export function useSelectedTaskActions(
  tasks: Task[],
  selectAll: () => void,
  listKey: string,
) {
  const openSchedule = useOpenTaskSchedule();
  const [moveRequest, setMoveRequest] = useState<{
    ids: ReadonlySet<string>;
    listKey: string;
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
    setMoveRequest({ ids, listKey });
  }

  function restoreMoveFocus() {
    const anchor = moveAnchor.current;
    const target =
      anchor?.isConnected && !anchor.matches(':disabled')
        ? anchor
        : document.querySelector<HTMLElement>('.workspace-content h1');
    target?.focus({ preventScroll: true });
  }

  async function moveTo(destination: MoveDestination) {
    if (!moveRequest || moveRequest.listKey !== listKey) return;
    const activeProjects = new Set(
      useStore
        .getState()
        .projects.filter((project) => !project.archived)
        .map((project) => project.id),
    );
    if (destination.kind === 'project' && !activeProjects.has(destination.id)) {
      toast.error('This project is unavailable.');
      return;
    }
    await updateTasks(moveRequest.ids, (task) => ({
      ...task,
      ...(destination.kind === 'project'
        ? { projectId: destination.id, undatedList: null }
        : moveToUndatedList(destination.kind)),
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
  const trigger = useRef<HTMLButtonElement>(null);
  const projects = useStore((state) => state.projects).filter(
    (project) => !project.archived,
  );
  return (
    <Dropdown.DropdownMenu
      open={selection.moveOpen}
      onOpenChange={(open) => {
        if (open && trigger.current) selection.move(trigger.current);
        else selection.closeMove();
      }}
    >
      <Tooltip>
        <TooltipTrigger asChild>
          <Dropdown.DropdownMenuTrigger asChild>
            <Button
              ref={trigger}
              variant="ghost"
              className={`${buttonClass} aria-expanded:bg-sidebar-accent`}
              aria-label="Move selected tasks"
              disabled={selection.disabled}
            >
              <ArrowRight className="size-4.5" />
            </Button>
          </Dropdown.DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent side="top" onEscapeKeyDown={onEscapeKeyDown}>
          Move
        </TooltipContent>
      </Tooltip>
      <Dropdown.DropdownMenuContent
        aria-labelledby={undefined}
        aria-label="Move tasks"
        className="min-w-44"
        side="top"
        align="center"
        sideOffset={7}
        collisionPadding={8}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          selection.restoreMoveFocus();
        }}
      >
        <Dropdown.DropdownMenuLabel>Move to</Dropdown.DropdownMenuLabel>
        {undatedTaskLists.map((kind) => {
          const { label, icon: Icon, tone, fill } = undatedListOptions[kind];
          return (
            <Dropdown.DropdownMenuItem
              key={kind}
              className="[--task-list-icon-cutout:var(--ui-surface)] data-[highlighted]:[--task-list-icon-cutout:var(--ui-menu-hover)]"
              onSelect={() => void selection.moveTo({ kind })}
            >
              <Icon aria-hidden="true" className={`${tone} ${fill}`} />
              {label}
            </Dropdown.DropdownMenuItem>
          );
        })}
        {projects.length > 0 && (
          <>
            <Dropdown.DropdownMenuSeparator />
            <Dropdown.DropdownMenuLabel>Projects</Dropdown.DropdownMenuLabel>
            {projects.map(({ id, name }) => (
              <Dropdown.DropdownMenuItem
                key={id}
                onSelect={() => void selection.moveTo({ kind: 'project', id })}
              >
                <ProjectProgressRing projectId={id} className="size-3.5" />
                <span className="min-w-0 wrap-anywhere">{name}</span>
              </Dropdown.DropdownMenuItem>
            ))}
          </>
        )}
      </Dropdown.DropdownMenuContent>
    </Dropdown.DropdownMenu>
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
