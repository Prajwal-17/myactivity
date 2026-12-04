import { useRef, useState, type ReactElement } from 'react';
import type { Task } from '@myactivity/shared/domain';
import { useStore } from '@/src/store';
import { ProjectMoveDialog } from './ProjectMoveDialog';
import { moveToUndatedList } from '@myactivity/shared/domain/task-lists';
import { useOpenTaskSchedule } from './TaskSchedule';
import { copyTasks } from '@/src/features/attachments/task-clipboard';
import { duplicateTask } from './task-actions';
import { removeTaskWithUndo } from './task-removal';
import {
  ArrowRight,
  CalendarDays,
  Check,
  CircleCheckIcon,
  Copy,
  Pencil,
  Trash2,
  ArrowCounterClockwise,
} from './ui/icons';
import { RowContextMenu, type RowMenuActions } from './ui/row-context-menu';

export function TaskRowMenu({
  task,
  children,
  disabled,
  onComplete,
  onEdit,
  onSelectTask,
  selecting,
  selected,
  selectionActions,
}: {
  task: Task;
  children: ReactElement;
  disabled: boolean;
  onComplete: () => Promise<void>;
  onEdit: () => void;
  onSelectTask?: () => void;
  selecting?: boolean;
  selected?: boolean;
  selectionActions?: RowMenuActions;
}) {
  const openSchedule = useOpenTaskSchedule();
  const [moving, setMoving] = useState(false);
  const moveAnchor = useRef<HTMLElement | null>(null);

  function restoreMoveFocus() {
    const target = moveAnchor.current?.isConnected
      ? moveAnchor.current
      : document.querySelector<HTMLElement>('.workspace-content h1');
    target?.focus({ preventScroll: true });
  }

  const selectAction =
    onSelectTask && !selected
      ? [
          {
            label: 'Select task',
            icon: CircleCheckIcon,
            run: onSelectTask,
          },
        ]
      : [];

  return (
    <>
      <RowContextMenu
        label={selected ? 'Selected task actions' : `Actions for ${task.title}`}
        className={selected ? 'w-56' : undefined}
        disabled={disabled}
        actions={
          selecting
            ? selected
              ? (selectionActions ?? [])
              : [selectAction]
            : [
                [
                  {
                    label: 'Edit task',
                    icon: Pencil,
                    opensPanel: true,
                    run: onEdit,
                  },
                ],
                [
                  {
                    label: 'When…',
                    icon: CalendarDays,
                    run: (anchor, menuItemRect) =>
                      openSchedule(task, anchor, menuItemRect),
                    opensPanel: true,
                  },
                  {
                    label: 'Move…',
                    icon: ArrowRight,
                    run: (anchor) => {
                      moveAnchor.current = anchor;
                      setMoving(true);
                    },
                    opensPanel: true,
                  },
                ],
                [
                  {
                    label: task.done ? 'Mark as open' : 'Mark as complete',
                    icon: task.done ? ArrowCounterClockwise : Check,
                    run: () => void onComplete(),
                  },
                  {
                    label: 'Duplicate task',
                    icon: Copy,
                    run: () => void duplicateTask(task),
                  },
                  ...selectAction,
                ],
                [
                  {
                    label: 'Copy task',
                    icon: Copy,
                    run: () => void copyTasks([task]),
                  },
                ],
                [
                  {
                    label: 'Move to Trash',
                    icon: Trash2,
                    destructive: true,
                    shortcut: 'Delete',
                    run: (anchor) => {
                      void removeTaskWithUndo(task).then(() => {
                        if (
                          !anchor.isConnected &&
                          document.activeElement === document.body
                        )
                          document
                            .querySelector<HTMLElement>('.workspace-content h1')
                            ?.focus({ preventScroll: true });
                      });
                    },
                  },
                ],
              ]
        }
      >
        {children}
      </RowContextMenu>
      {moving && (
        <ProjectMoveDialog
          open
          task={task}
          onClose={() => setMoving(false)}
          onRestoreFocus={restoreMoveFocus}
          onSelect={(destination) =>
            void useStore.getState().updateTask(
              task.id,
              'list' in destination
                ? moveToUndatedList(destination.list)
                : {
                    projectId: destination.projectId,
                    headingId: destination.headingId ?? null,
                    undatedList: null,
                  },
            )
          }
        />
      )}
    </>
  );
}
