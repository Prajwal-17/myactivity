'use client';
import { cn } from '@/lib/utils';
import { useDroppable } from '@dnd-kit/core';
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { StickyNote, Trash2 } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { TaskEditor } from '@/components/task-editor';
import { completionLabel, dateKey, type Task } from '@/lib/tasks';
import { outlineRows, type DropPlan } from '@/lib/task-tree';

export function Complete({ task, toggle }: { task: Task; toggle: () => void }) {
  return (
    <span className="complete-hitbox inline-flex h-10 w-8 shrink-0 items-center pl-0.5">
      <Checkbox
        className="complete size-[18px] rounded-[6px] border border-checkbox-border bg-checkbox shadow-[inset_0_1px_2px_#0003,inset_0_1px_0_#ffffff08] transition-[background,border-color,transform,box-shadow] duration-150 hover:border-primary/70 hover:bg-primary/10 active:scale-[0.88] data-checked:border-primary data-checked:bg-primary data-checked:text-primary-foreground data-checked:shadow-[0_1px_4px_#0003,inset_0_1px_0_#ffffff30] focus-visible:ring-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary/60 focus-visible:outline-offset-3 after:-inset-1.5 dark:bg-checkbox dark:data-checked:bg-primary [&_[data-slot=checkbox-indicator]]:animate-[check-in_160ms_ease-out] [&_svg]:size-3 [&_svg]:stroke-[2.5]"
        checked={Boolean(task.completedAt)}
        onCheckedChange={toggle}
        aria-label={`${task.completedAt ? 'Reopen' : 'Complete'} ${task.title || 'task'}`}
        title={
          task.completedDate
            ? `Completed ${task.completedDate}`
            : 'Mark complete'
        }
      />
    </span>
  );
}
export function CompletionDate({ task }: { task: Task }) {
  return task.completedDate ? (
    <span
      className="completion-date mt-2.5 ml-2 shrink-0 whitespace-nowrap text-xs leading-5 text-primary/90 tabular-nums"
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
      <span className="absolute right-1 bottom-1.5 max-w-[75%] truncate rounded-md bg-accent px-2 py-1 text-xs text-foreground shadow-lg">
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
}: {
  task: Task;
  depth: number;
  toggle: (task: Task) => void;
  open: (id: string) => void;
  ghost: boolean;
  onDelete?: (id: string) => void;
}) {
  const { attributes, listeners, setNodeRef } = useSortable({ id: task.id });
  return (
    <div
      ref={setNodeRef}
      className={cn(
        'task-row group relative ml-[calc(var(--depth)*var(--indent))] flex min-h-10 items-start rounded-lg px-2 transition-colors duration-100 hover:bg-accent/60',
        ghost && 'dragging pointer-events-none opacity-20',
        task.completedAt && 'finished',
      )}
      style={{ '--depth': depth } as React.CSSProperties}
      data-task-id={task.id}
      data-depth={depth}
    >
      <Complete task={task} toggle={() => toggle(task)} />
      {task.assignedDate && (
        <span
          className={cn(
            'assigned-date shrink-0 pt-[9px] pr-2 text-xs leading-[22px] whitespace-nowrap text-muted-foreground tabular-nums',
            task.assignedDate === dateKey(new Date()) &&
              'today-date text-primary',
          )}
        >
          {completionLabel(task.assignedDate)}
        </span>
      )}
      <button
        className="task-body flex min-w-0 flex-1 cursor-grab touch-pan-y items-start gap-1.5 self-stretch py-[9px] text-left leading-[22px] select-none active:cursor-grabbing focus:outline-none [&:focus-visible_.task-label]:underline [&:focus-visible_.task-label]:decoration-primary/60 [&:focus-visible_.task-label]:underline-offset-4"
        {...attributes}
        {...listeners}
        onClick={() => open(task.id)}
        aria-label={`Open ${task.title || 'untitled task'}`}
      >
        {task.notes && (
          <StickyNote
            size={14}
            className="note-indicator mt-1 shrink-0 text-muted-foreground"
            aria-label="Has notes"
          />
        )}
        <span
          className={cn(
            'task-label max-w-[80ch] text-[15px] whitespace-pre-wrap wrap-anywhere transition-colors',
            task.completedAt &&
              'text-muted-foreground/70 line-through decoration-muted-foreground/40',
          )}
        >
          {task.title || 'Untitled task'}
        </span>
      </button>
      <CompletionDate task={task} />
      {onDelete && (
        <button
          className="subtask-delete ml-1 flex h-10 w-6 shrink-0 items-center justify-center text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 hover:text-destructive focus-visible:opacity-100 [@media(pointer:coarse)]:opacity-60"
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
        'task-input min-h-10 pl-10 [&_textarea]:min-h-10 [&_textarea]:w-full [&_textarea]:py-[9px] [&_textarea]:text-[15px] [&_textarea]:leading-[22px] [&_textarea]:outline-none [&_textarea::placeholder]:text-muted-foreground/75 max-[700px]:[&_textarea]:text-base',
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
export function TaskSection({
  week,
  tasks,
  onAdd,
  onPasteTasks,
  toggle,
  open,
  someday = false,
  plan,
  draggedIds,
}: {
  week: string;
  tasks: Task[];
  onAdd: (title: string) => void;
  onPasteTasks?: (text: string) => boolean;
  toggle: (task: Task) => void;
  open: (id: string) => void;
  someday?: boolean;
  plan: DropPlan | null;
  draggedIds: Set<string>;
}) {
  const { setNodeRef } = useDroppable({ id: `section:${week}` });
  const rows = outlineRows(tasks),
    guide = plan?.week === week ? plan : null;
  return (
    <section
      ref={setNodeRef}
      className={cn(
        'task-section relative',
        someday ? 'someday mt-7 max-[700px]:mt-5' : 'this-week',
      )}
      aria-label={someday ? 'Some day' : 'Weekly tasks'}
    >
      {someday && (
        <h2 className="mb-1.5 px-2 text-base font-medium tracking-[-0.3px] text-muted-foreground">
          Some day
        </h2>
      )}
      <div className="task-rows relative">
        <SortableContext
          items={rows.map((r) => r.task.id)}
          strategy={verticalListSortingStrategy}
        >
          {rows.map(({ task, depth }) => (
            <div key={task.id} className="relative">
              {guide?.beforeId === task.id && <DropGuide plan={guide} />}
              <TaskRow
                {...{ task, depth, toggle, open }}
                ghost={draggedIds.has(task.id)}
              />
            </div>
          ))}
        </SortableContext>
        <div className="relative">
          {guide && !guide.beforeId && <DropGuide plan={guide} />}
          <TaskInput
            onAdd={onAdd}
            onPasteTasks={onPasteTasks}
            label={someday ? 'New some day task' : 'New weekly task'}
            placeholder={someday ? 'Something for later…' : 'Write a task…'}
          />
        </div>
      </div>
    </section>
  );
}
