/* eslint-disable jsx-a11y/prefer-tag-over-role -- A sortable row contains separate interactive controls, so it cannot be a nested button. */
/* eslint-disable react/react-compiler -- dnd-kit v6 exposes ref-backed sensor values; this component is intentionally not compiler-memoized. */
'use client';
import { Checkbox } from '@/components/ui/checkbox';
import { useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  AlignLeft,
  CornerDownRight,
  MoreHorizontal,
  Paperclip,
  Repeat2,
} from 'lucide-react';
import type { Snapshot, Task } from '@/lib/core/types';
import { dateLabel } from '@/lib/core/dates';
import { taskImages } from '@/lib/core/images';
import { hasDescription } from '@/lib/core/views';
import { ActionMenu, type MenuAction } from './primitives';
import { openTask, useUI } from '@/lib/ui-store';
import type { Dispatch } from './organization';
import { taskCheckClass } from './styles';
export function TaskRow({
  task,
  snapshot,
  current,
  dispatch,
  actions,
  compact = false,
  prefix = '',
  showChildren = true,
  depth = 0,
  getActions,
}: {
  task: Task;
  snapshot: Snapshot;
  current: string;
  dispatch: Dispatch;
  actions: MenuAction[];
  compact?: boolean;
  prefix?: string;
  showChildren?: boolean;
  depth?: number;
  getActions?: (task: Task) => MenuAction[];
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const ui = useUI(),
    selected = ui.selected === task.id,
    multi = ui.selection.includes(task.id);
  const sortable = useSortable({
    id: `${prefix}task:${task.id}`,
    data: { kind: 'task', task },
    disabled: !!task.deletedAt,
  });
  const children = snapshot.tasks.filter(
      (t) => t.parentId === task.id && !t.deletedAt,
    ),
    list = snapshot.lists.find((l) => l.id === task.listId),
    parent = snapshot.tasks.find((t) => t.id === task.parentId),
    images = taskImages(snapshot, task.id);
  return (
    <>
      <div
        ref={sortable.setNodeRef}
        style={{
          transform: CSS.Transform.toString(sortable.transform),
          transition: sortable.transition,
          opacity: sortable.isDragging ? 0.35 : undefined,
        }}
        {...sortable.attributes}
        {...sortable.listeners}
        role="button"
        tabIndex={0}
        aria-label={`Task: ${task.title}`}
        aria-pressed={selected || multi}
        data-task-id={task.id}
        className={`task-row group/task relative flex min-h-11 cursor-default touch-pan-y items-center gap-3 rounded-none px-2 py-1.5 outline-offset-[-2px] transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-ring max-[767px]:min-h-11 max-[767px]:gap-2 ${depth ? 'ml-7 min-h-9' : ''} ${selected ? 'bg-accent' : ''} ${multi ? 'bg-accent' : ''} ${compact ? 'min-h-9' : ''}`}
        onContextMenu={(e) => {
          e.preventDefault();
          setMenuOpen(true);
        }}
        onClick={(e) => {
          if (e.ctrlKey || e.metaKey || e.shiftKey) {
            ui.set({
              selection: multi
                ? ui.selection.filter((id) => id !== task.id)
                : [...ui.selection, task.id],
            });
            return;
          }
          openTask(task.id);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            openTask(task.id);
          } else sortable.listeners?.onKeyDown?.(e);
        }}
      >
        <Checkbox
          checked={task.status !== 'open'}
          className={`${taskCheckClass} ${task.status !== 'open' ? 'border-success bg-success' : ''}`}
          aria-label={`${task.status === 'open' ? 'Complete' : 'Reopen'} ${task.title}`}
          onClick={(e) => e.stopPropagation()}
          onCheckedChange={() => {
            void dispatch(
              {
                type: 'task.status',
                ids: [task.id],
                status: task.status === 'open' ? 'completed' : 'open',
              },
              task.status === 'open' ? 'Task completed' : 'Task reopened',
            );
          }}
        />
        <div className="task-row-title min-w-0 flex-1 overflow-hidden leading-normal">
          <span
            className={`block truncate text-sm font-medium text-foreground ${task.status !== 'open' ? 'text-muted-foreground line-through' : ''}`}
          >
            {task.title}
          </span>
          {parent && depth === 0 && (
            <small className="flex items-center gap-1 text-[13px] text-muted-foreground">
              <CornerDownRight size={11} />
              {parent.title}
            </small>
          )}
        </div>
        <div className="task-metadata flex items-center gap-2.5 whitespace-nowrap text-xs text-muted-foreground tabular-nums transition-[padding] group-hover/task:pr-4 [&>span]:flex [&>span]:items-center [&>span]:gap-[3px] max-[767px]:max-w-[110px] max-[767px]:gap-1 max-[767px]:pr-0 max-[767px]:text-[13px]">
          {images.length > 0 && (
            <Paperclip size={13} aria-label="Has attachments" />
          )}
          {hasDescription(task) && (
            <AlignLeft size={13} aria-label="Has description" />
          )}
          {task.seriesId && <Repeat2 size={13} aria-label="Repeating" />}
          {!compact && ui.view !== task.listId && (
            <span className="max-w-[85px] truncate max-[767px]:hidden">
              {list?.name}
            </span>
          )}
          {task.plannedDate && (
            <span
              className={
                task.plannedDate < current && task.status === 'open'
                  ? 'text-overdue'
                  : 'text-signal'
              }
            >
              {task.plannedTime ?? dateLabel(task.plannedDate, current)}
            </span>
          )}
        </div>
        <ActionMenu
          open={menuOpen}
          onOpenChange={setMenuOpen}
          label={`Task options: ${task.title}`}
          actions={actions}
          triggerClassName="absolute right-[3px] h-6 w-[21px] bg-surface-raised opacity-0 group-hover/task:opacity-100 group-focus-within/task:opacity-100 max-[767px]:static max-[767px]:w-[25px] max-[767px]:flex-[0_0_25px] max-[767px]:bg-transparent max-[767px]:opacity-55"
        >
          <MoreHorizontal size={16} />
        </ActionMenu>
      </div>
      {showChildren &&
        children
          .sort((a, b) => a.position - b.position)
          .map((child) => (
            <TaskRow
              key={child.id}
              task={child}
              snapshot={snapshot}
              current={current}
              dispatch={dispatch}
              actions={getActions?.(child) ?? []}
              compact
              prefix={`${prefix}child-`}
              depth={depth + 1}
              showChildren={depth < 1}
              getActions={getActions}
            />
          ))}
    </>
  );
}
