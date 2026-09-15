'use client';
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
        className="complete rounded-full"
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
export function CompletionDate({ task }: { task: Task }) {
  return task.completedDate ? (
    <span
      className="completion-date mt-[calc(var(--row-pad,9px)+1px)] ml-2 shrink-0 whitespace-nowrap text-xs leading-5 text-primary/90 tabular-nums"
      title={`Completed ${task.completedDate}`}
    >
      {completionLabel(task.completedDate)}
    </span>
  ) : null;
}
export function DropGuide({
  plan,
  rootLabel = 'Main task',
}: {
  plan: DropPlan;
  rootLabel?: string;
}) {
  return (
    <output
      className="drop-guide pointer-events-none absolute inset-x-0 -top-px z-10 h-0.5 pl-[calc(var(--depth)*var(--indent)+10px)]"
      style={{ '--depth': plan.depth } as React.CSSProperties}
      data-drop-depth={plan.depth}
      data-drop-parent={plan.parentId ?? 'root'}
    >
      <span className="relative block h-0.5 rounded-full bg-primary before:absolute before:-left-0.5 before:-top-0.5 before:size-1.5 before:rounded-full before:bg-primary" />
      <span className="absolute right-1 bottom-1.5 max-w-[75%] truncate rounded-sm bg-accent px-2 py-1 text-xs text-foreground shadow-lg">
        {plan.parentId
          ? `Subtask of ${plan.parentTitle || 'untitled task'}`
          : rootLabel}
      </span>
    </output>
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
        'task-row group relative ml-[calc(var(--depth)*var(--indent))] flex min-h-[var(--row-height)] items-start px-2 transition-colors duration-100 hover:bg-accent/50',
        nested
          ? '[--row-height:32px] [--row-pad:5px]'
          : '[--row-height:40px] [--row-pad:9px]',
        selected && 'bg-white/[0.09] hover:bg-white/[0.12]',
        ghost && 'dragging pointer-events-none opacity-20',
        task.completedAt && 'finished',
      )}
      style={{ '--depth': depth } as React.CSSProperties}
      data-selected={selected}
      data-task-id={task.id}
      data-depth={depth}
    >
      <button
        className="task-body flex min-w-0 flex-1 cursor-grab touch-pan-y items-start gap-1.5 self-stretch py-[var(--row-pad)] text-left leading-[22px] select-none active:cursor-grabbing focus:outline-none [&:focus-visible_.task-label]:underline [&:focus-visible_.task-label]:decoration-primary/60 [&:focus-visible_.task-label]:underline-offset-4"
        {...attributes}
        {...listeners}
        aria-pressed={selected}
        title="Ctrl/Cmd-click to select; Shift-click to select a range"
        onKeyDownCapture={(event) => {
          if (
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
            selection &&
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
        <span
          className={cn(
            'task-label max-w-[80ch] whitespace-pre-wrap wrap-anywhere transition-colors',
            nested
              ? 'text-[15px] text-[#cdcdd1]'
              : 'text-base/[22px] text-foreground',

            task.completedAt &&
              'text-muted-foreground/70 line-through decoration-muted-foreground/40',
          )}
        >
          {task.title || 'Untitled task'}
        </span>
      </button>
      <button
        className="task-details-indicators"
        onClick={() => open(task.id)}
        aria-label={`Details for ${task.title || 'task'}`}
      >
        {task.notes && <StickyNote size={14} aria-label="Has notes" />}
        {hasImage && <ImageIcon size={14} aria-label="Has images" />}
        {subtasks.length > 0 && <SubtaskProgress tasks={subtasks} />}
      </button>
      <Complete task={task} toggle={() => toggle(task)} />
      {onDelete && (
        <button
          className="subtask-delete ml-1 flex h-[var(--row-height)] w-6 shrink-0 items-center justify-center text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 hover:text-destructive focus-visible:opacity-100 [@media(pointer:coarse)]:opacity-60"
          aria-label={`Delete subtask ${task.title}`}
          onClick={() => onDelete(task.id)}
        >
          <Trash2 size={13} />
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
    <div
      className={cn(
        'task-input min-h-8 pl-10 [&_textarea]:min-h-8 [&_textarea]:w-full [&_textarea]:py-[5px] [&_textarea]:text-[15px] [&_textarea]:leading-[22px] [&_textarea]:outline-none [&_textarea::placeholder]:text-muted-foreground/75 max-[700px]:[&_textarea]:text-base',
        className,
      )}
    >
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
  const guide =
    plan?.week === week && (plan.assignedDate ?? null) === date ? plan : null;
  const day = date ? parseDate(date) : null;
  const title = day
    ? day.toLocaleDateString('en', { day: 'numeric', month: 'short' })
    : 'Someday';
  return (
    <section
      ref={setNodeRef}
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
            <div key={task.id} className="relative">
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
              '--empty-lines': Math.max(0, (someday ? 3 : 8) - rows.length - 1),
            } as React.CSSProperties
          }
          aria-hidden="true"
        />
      </div>
    </section>
  );
}
