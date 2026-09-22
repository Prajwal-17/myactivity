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
  ListChecks,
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
export function TaskRow({
  task,
  snapshot,
  current,
  dispatch,
  actions,
  compact = false,
  prefix = '',
}: {
  task: Task;
  snapshot: Snapshot;
  current: string;
  dispatch: Dispatch;
  actions: MenuAction[];
  compact?: boolean;
  prefix?: string;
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
      className={`task-row ${selected ? 'selected' : ''} ${multi ? 'multi-selected' : ''} ${task.status !== 'open' ? 'is-complete' : ''} ${compact ? 'compact' : ''}`}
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
        className={`task-check ${task.status !== 'open' ? 'checked' : ''}`}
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
      <div className="task-row-title">
        <span>{task.title}</span>
        {parent && (
          <small className="parent-context">
            <CornerDownRight size={11} />
            {parent.title}
          </small>
        )}
      </div>
      <div className="task-metadata">
        {children.length > 0 && (
          <span title="Subtask progress">
            <ListChecks size={13} />
            {children.filter((c) => c.status !== 'open').length}/
            {children.length}
          </span>
        )}
        {images.length > 0 && (
          <Paperclip size={13} aria-label="Has attachments" />
        )}
        {hasDescription(task) && (
          <AlignLeft size={13} aria-label="Has description" />
        )}
        {task.seriesId && <Repeat2 size={13} aria-label="Repeating" />}
        {!compact && ui.view !== task.listId && (
          <span className="task-list-label">{list?.name}</span>
        )}
        {task.plannedDate && (
          <span
            className={
              task.plannedDate < current && task.status === 'open'
                ? 'overdue'
                : 'date-label'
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
      >
        <MoreHorizontal size={16} />
      </ActionMenu>
    </div>
  );
}
