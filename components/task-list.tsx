'use client';
/* eslint-disable jsx-a11y/prefer-tag-over-role -- Task triggers contain native links; buttons cannot contain anchors. */
import { TaskText } from './task-text';
import { useSelection } from './task-selection';
import { cn } from '@/lib/utils';
import { useDroppable } from '@dnd-kit/core';
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { StickyNote, ImageIcon, Trash2 } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { TaskEditor } from '@/components/task-editor';
import {
  completionLabel,
  calendarDate,
  children,
  dateKey,
  parseDate,
  type Task,
} from '@/lib/tasks';
import { type DropPlan } from '@/lib/task-tree';

export function Complete({ task, toggle }: { task: Task; toggle: () => void }) {
  return (
    <span className="complete-hitbox">
      <Checkbox
        className="complete"
        checked={Boolean(task.completedAt)}
        onCheckedChange={toggle}
        aria-label={`${task.completedAt ? 'Reopen' : 'Complete'} ${task.title || 'task'}`}
        title={
          task.completedDate
            ? `Completed ${completionLabel(task.completedDate)} · click to reopen`
            : 'Mark complete'
        }
      />
    </span>
  );
}
export function DropGuide({
  plan,
  rootLabel = 'Task',
}: {
  plan: DropPlan;
  rootLabel?: string;
}) {
  return (
    <output
      className="drop-guide"
      aria-label={`Drop ${rootLabel.toLowerCase()} here`}
      data-drop-parent={plan.parentId ?? 'root'}
    >
      <span />
    </output>
  );
}
export function DragPreview({
  task,
  count = 1,
}: {
  task: Task;
  count?: number;
}) {
  return (
    <div className="drag-preview">
      <span className="drag-preview-title">
        {task.title || 'Untitled task'}
      </span>
      {count > 1 && <span className="drag-count">{count}</span>}
    </div>
  );
}
export function TaskRow({
  task,
  depth,
  toggle,
  open,
  ghost,
  onDelete,
  subtasks = [],
  hasImage = false,
}: {
  task: Task;
  depth: number;
  toggle: (task: Task) => void;
  open: (id: string) => void;
  ghost: boolean;
  onDelete?: (id: string) => void;
  subtasks?: Task[];
  hasImage?: boolean;
}) {
  const { attributes, listeners, setNodeRef } = useSortable({ id: task.id });
  const selection = useSelection();
  const selected = Boolean(selection?.ids.includes(task.id));
  const nested = depth > 0 || Boolean(onDelete);
  return (
    <div
      ref={setNodeRef}
      className={cn(
        'task-row',
        nested && 'subtask-row',
        selected && 'is-selected',
        ghost && 'is-drag-source',
        task.completedAt && 'finished',
      )}
      data-selected={selected}
      data-task-id={task.id}
      data-depth={depth}
    >
      {nested && <Complete task={task} toggle={() => toggle(task)} />}
      <div
        className="task-body"
        {...attributes}
        {...listeners}
        role="button"
        tabIndex={0}
        onKeyDown={(event) => listeners?.onKeyDown?.(event)}
        aria-pressed={selected}
        title={
          selection?.enabled
            ? 'Ctrl/Cmd-click to select; Shift-click to select a range'
            : undefined
        }
        onKeyDownCapture={(event) => {
          if (event.target !== event.currentTarget) return;
          if (event.key === 'Enter') {
            event.preventDefault();
            open(task.id);
            return;
          }
          if (
            selection?.enabled &&
            event.code === 'Space' &&
            (event.ctrlKey || event.metaKey || event.shiftKey)
          ) {
            event.preventDefault();
            event.stopPropagation();
            selection?.choose(task.id, event);
          }
        }}
        onClick={(event) => {
          if (
            selection?.enabled &&
            (event.ctrlKey ||
              event.metaKey ||
              event.shiftKey ||
              selection.mode ||
              selection.ids.length)
          ) {
            event.preventDefault();
            selection.choose(task.id, event);
          } else open(task.id);
        }}
        aria-label={`Open ${task.title || 'untitled task'}`}
      >
        {task.notes && (
          <StickyNote
            className="task-note-icon"
            size={14}
            strokeWidth={1.7}
            aria-label="Has notes"
          />
        )}
        <span className="task-label">
          <TaskText text={task.title || 'Untitled task'} />
        </span>
        {subtasks.length > 0 && <SubtaskProgress tasks={subtasks} />}
      </div>
      <button
        className="task-details-indicators"
        onClick={() => open(task.id)}
        aria-label={`Details for ${task.title || 'task'}`}
      >
        {hasImage && <ImageIcon size={14} aria-label="Has images" />}
      </button>
      {!nested && <Complete task={task} toggle={() => toggle(task)} />}
      {onDelete && (
        <button
          className="subtask-delete"
          aria-label={`Delete subtask ${task.title || 'Untitled task'}`}
          title="Delete subtask"
          onClick={() => onDelete(task.id)}
        >
          <Trash2 size={17} strokeWidth={1.6} />
        </button>
      )}
    </div>
  );
}
export function TaskInput({
  onAdd,
  onPasteTasks,
  label,
  placeholder,
  className,
}: {
  onAdd: (title: string) => void;
  onPasteTasks?: (text: string) => boolean;
  label: string;
  placeholder: string;
  className?: string;
}) {
  return (
    <div className={cn('task-input', className)}>
      <TaskEditor
        value=""
        onCommit={onAdd}
        onPasteTasks={onPasteTasks}
        clearAfterSave
        aria-label={label}
        placeholder={placeholder}
        maxLength={500}
        autoComplete="off"
      />
    </div>
  );
}
export function SubtaskProgress({ tasks }: { tasks: Task[] }) {
  const done = tasks.filter((t) => t.completedAt).length;
  return (
    <span
      className="subtask-progress"
      title={`${done} of ${tasks.length} subtasks complete`}
    >
      <svg
        viewBox="0 0 20 20"
        width="19"
        height="19"
        aria-label={`${done} of ${tasks.length} subtasks complete, ${tasks.length - done} remaining`}
      >
        <circle
          cx="10"
          cy="10"
          r="7"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          opacity="0.25"
        />
        <circle
          cx="10"
          cy="10"
          r="7"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          pathLength="100"
          strokeDasharray={`${(done / tasks.length) * 100} 100`}
          transform="rotate(-90 10 10)"
        />
      </svg>
    </span>
  );
}
export function TaskSection({
  week,
  date = null,
  tasks,
  onAdd,
  onPasteTasks,
  toggle,
  open,
  someday = false,
  plan,
  draggedIds,
  imageTaskIds = new Set(),
  hideCompleted = false,
}: {
  week: string;
  date?: string | null;
  tasks: Task[];
  onAdd: (title: string) => void;
  onPasteTasks?: (text: string) => boolean;
  toggle: (task: Task) => void;
  open: (id: string) => void;
  someday?: boolean;
  plan: DropPlan | null;
  draggedIds: Set<string>;
  imageTaskIds?: Set<string>;
  hideCompleted?: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `section:${someday ? 'someday' : date}`,
  });
  const rows = children(tasks, null).filter(
    (t) =>
      t.week === week &&
      (someday || t.assignedDate === date) &&
      (!hideCompleted ||
        !t.completedAt ||
        children(tasks, t.id).some((c) => !c.completedAt)),
  );
  const datedSubtasks = someday
    ? []
    : tasks.filter(
        (task) =>
          task.parentId &&
          task.week === week &&
          task.assignedDate === date &&
          (!hideCompleted || !task.completedAt),
      );
  const guide =
    plan?.week === week && (plan.assignedDate ?? null) === date ? plan : null;
  const day = date ? parseDate(date) : null;
  const title = day ? calendarDate(day) : 'Someday';
  return (
    <section
      ref={setNodeRef}
      data-date={date ?? undefined}
      className={cn(
        'task-section',
        someday && 'someday',
        date === dateKey(new Date()) && 'is-today',
        isOver && 'drop-active',
      )}
      aria-label={
        someday
          ? 'Someday'
          : day!.toLocaleDateString('en', {
              weekday: 'long',
              month: 'short',
              day: 'numeric',
            })
      }
    >
      <h2 className="day-heading">
        <span>{title}</span>
        {day && (
          <span className="day-name">
            {day.toLocaleDateString('en', { weekday: 'short' })}
          </span>
        )}
      </h2>
      <div className="task-rows">
        <SortableContext
          items={rows.map((t) => t.id)}
          strategy={verticalListSortingStrategy}
        >
          {rows.map((task) => (
            <div key={task.id} className="task-row-slot">
              {guide?.beforeId === task.id && (
                <DropGuide plan={guide} rootLabel={title} />
              )}
              <TaskRow
                task={task}
                depth={0}
                toggle={toggle}
                open={open}
                ghost={draggedIds.has(task.id)}
                subtasks={children(tasks, task.id)}
                hasImage={imageTaskIds.has(task.id)}
              />
            </div>
          ))}
        </SortableContext>
        {datedSubtasks.map((task) => {
          const parent = tasks.find((item) => item.id === task.parentId);
          return (
            <div className="day-subtask" key={task.id}>
              <button onClick={() => open(task.id)}>
                <span>{task.title || 'Untitled subtask'}</span>
                {parent && <small>{parent.title}</small>}
              </button>
              <Complete task={task} toggle={() => toggle(task)} />
            </div>
          );
        })}
        <div className="relative">
          {guide && !guide.beforeId && (
            <DropGuide plan={guide} rootLabel={title} />
          )}
          <TaskInput
            onAdd={onAdd}
            onPasteTasks={onPasteTasks}
            label={someday ? 'New someday task' : `New task for ${title}`}
            placeholder="Add a task…"
          />
        </div>
        <div
          className="empty-rules"
          style={
            {
              '--empty-lines': Math.max(
                0,
                (someday ? 3 : 8) - rows.length - datedSubtasks.length - 1,
              ),
            } as React.CSSProperties
          }
          aria-hidden="true"
        />
      </div>
    </section>
  );
}
