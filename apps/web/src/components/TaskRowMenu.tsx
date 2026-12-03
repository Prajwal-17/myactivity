import { useRef, useState, type ReactElement } from 'react';
import type { Task } from '@myactivity/shared/domain';
import { useStore } from '@/src/store';
import { toast } from 'sonner';
import { ProjectMoveDialog } from './ProjectMoveDialog';
import { useOpenTaskSchedule } from './TaskSchedule';
import { copyTask, duplicateTask } from './task-actions';
import { removeTaskWithUndo } from './task-removal';
import {
  ArrowRight,
  CalendarDays,
  Check,
  CircleCheckIcon,
  Copy,
  Link,
  Pencil,
  Trash2,
  ArrowCounterClockwise,
} from './ui/icons';
import { RowContextMenu, type RowMenuActions } from './ui/row-context-menu';

export function TaskRowMenu({
  task,
  children,
  disabled,
  onEdit,
  onComplete,
  onSelectTask,
  selecting,
  selected,
  selectionActions,
}: {
  task: Task;
  children: ReactElement;
  disabled: boolean;
  onEdit: () => void;
  onComplete: () => Promise<void>;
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
                    run: onEdit,
                    opensPanel: true,
                  },
                  ...selectAction,
                  {
                    label: 'When…',
                    icon: CalendarDays,
                    run: (anchor) => openSchedule(task, anchor),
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
                ],
                [
                  {
                    label: 'Copy task as Markdown',
                    icon: Copy,
                    run: () => void copyTask(task, 'text'),
                  },
                  {
                    label: 'Copy link',
                    icon: Link,
                    run: () => void copyTask(task, 'link'),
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
          value={task.projectId}
          date={task.date ?? ''}
          onClose={() => setMoving(false)}
          onRestoreFocus={restoreMoveFocus}
          onSelect={async (id) => {
            if (id === task.projectId && (id || !task.date)) return;
            if (
              await useStore.getState().updateTask(task.id, {
                projectId: id,
                ...(!id && { date: null, time: null }),
              })
            )
              toast.success('Task moved');
          }}
        />
      )}
    </>
  );
}
