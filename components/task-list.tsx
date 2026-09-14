'use client';
import { useRef } from 'react';
import { useDroppable } from '@dnd-kit/core';
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { Check, StickyNote } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TaskEditor } from '@/components/task-editor';
import { completionLabel, dateKey, type Task } from '@/lib/tasks';
import { outlineRows, type DropPlan } from '@/lib/task-tree';

export function Complete({ task, toggle }: { task: Task; toggle: () => void }) {
  return (
    <Button
      variant="ghost"
      size="icon"
      className={`complete ${task.completedAt ? 'completed' : ''}`}
      onClick={toggle}
      aria-label={`${task.completedAt ? 'Reopen' : 'Complete'} ${task.title || 'task'}`}
      title={
        task.completedDate ? `Completed ${task.completedDate}` : 'Mark complete'
      }
    >
      <span className="check-circle">
        <Check size={13} strokeWidth={2.4} />
      </span>
    </Button>
  );
}
export function CompletionDate({ task }: { task: Task }) {
  return task.completedDate ? (
    <span className="completion-date" title={`Completed ${task.completedDate}`}>
      {completionLabel(task.completedDate)}
    </span>
  ) : null;
}
function DropGuide({ plan }: { plan: DropPlan }) {
  return (
    <output
      className="drop-guide"
      style={{ '--depth': plan.depth } as React.CSSProperties}
      data-drop-depth={plan.depth}
      data-drop-parent={plan.parentId ?? 'root'}
    >
      <span className="drop-guide-line" />
      <span className="drop-guide-label">
        {plan.parentId
          ? `Subtask of ${plan.parentTitle || 'untitled task'}`
          : 'Main task'}
      </span>
    </output>
  );
}
function TaskRow({
  task,
  depth,
  toggle,
  open,
  ghost,
}: {
  task: Task;
  depth: number;
  toggle: (task: Task) => void;
  open: (id: string) => void;
  ghost: boolean;
}) {
  const { attributes, listeners, setNodeRef } = useSortable({
    id: task.id,
    disabled: { droppable: ghost },
  });
  return (
    <div
      ref={setNodeRef}
      className={`task-row group flex items-start ${task.completedAt ? 'finished' : ''} ${ghost ? 'dragging' : ''}`}
      style={{ '--depth': depth } as React.CSSProperties}
      data-task-id={task.id}
      data-depth={depth}
    >
      <Complete task={task} toggle={() => toggle(task)} />
      {task.assignedDate && (
        <span
          className={`assigned-date shrink-0 ${task.assignedDate === dateKey(new Date()) ? 'today-date' : ''}`}
        >
          {completionLabel(task.assignedDate)}
        </span>
      )}
      <button
        className="task-body flex min-w-0 flex-1 items-center gap-2.5 text-left"
        {...attributes}
        {...listeners}
        onClick={() => open(task.id)}
        aria-label={`Open ${task.title || 'untitled task'}`}
      >
        <span className="task-label whitespace-pre-wrap break-words">
          {task.title || 'Untitled task'}
        </span>
        {task.notes && (
          <StickyNote
            size={12}
            className="note-indicator shrink-0"
            aria-label="Has notes"
          />
        )}
      </button>
      <CompletionDate task={task} />
    </div>
  );
}
export function TaskInput({
  onAdd,
  label,
  placeholder,
  className = '',
}: {
  onAdd: (title: string) => void;
  label: string;
  placeholder: string;
  className?: string;
}) {
  return (
    <div className={`task-input ${className}`}>
      <TaskEditor
        value=""
        onCommit={onAdd}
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
  toggle,
  open,
  someday = false,
  plan,
  draggedIds,
}: {
  week: string;
  tasks: Task[];
  onAdd: (title: string) => void;
  toggle: (task: Task) => void;
  open: (id: string) => void;
  someday?: boolean;
  plan: DropPlan | null;
  draggedIds: Set<string>;
}) {
  const { setNodeRef } = useDroppable({ id: `section:${week}` });
  const rows = outlineRows(tasks),
    inputRef = useRef<HTMLDivElement>(null);
  const guide = plan?.week === week ? plan : null;
  return (
    <section
      ref={setNodeRef}
      className={`task-section ${someday ? 'someday' : 'this-week'}`}
      aria-label={someday ? 'Some day' : 'Weekly tasks'}
    >
      {someday && <h2 className="font-semibold tracking-tight">Some day</h2>}
      <div className="task-rows">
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
        {guide && !guide.beforeId && <DropGuide plan={guide} />}
        <div ref={inputRef}>
          <TaskInput
            onAdd={onAdd}
            label={someday ? 'New some day task' : 'New weekly task'}
            placeholder={someday ? 'Something for later…' : 'Write a task…'}
          />
        </div>
        {!someday &&
          Array.from({ length: Math.max(0, 3 - rows.length) }, (_, i) => (
            <button
              key={i}
              type="button"
              aria-label="Write a task on this line"
              className="blank-line"
              onClick={() =>
                inputRef.current?.querySelector('textarea')?.focus()
              }
            />
          ))}
      </div>
    </section>
  );
}
