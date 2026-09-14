'use client';
import { cn } from '@/lib/utils';
import { useRef } from 'react';
import { useDroppable } from '@dnd-kit/core';
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { StickyNote } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { TaskEditor } from '@/components/task-editor';
import { completionLabel, dateKey, type Task } from '@/lib/tasks';
import { outlineRows, type DropPlan } from '@/lib/task-tree';

export function Complete({ task, toggle }: { task: Task; toggle: () => void }) {
  return (
    <span
      className={cn(
        'complete-hitbox inline-flex items-center shrink-0 w-8.75 h-11 pt-0 pr-2.75 pb-0 pl-0.75 max-[700px]:w-7.5 max-[700px]:min-w-7.5 max-[700px]:h-10.5 max-[700px]:pt-0 max-[700px]:pr-2.25 max-[700px]:pb-0 max-[700px]:pl-0',
      )}
    >
      <Checkbox
        className={cn(
          'complete w-4.5 h-4.5 shrink-0 border border-[#65656d] rounded-[5px] bg-[#0b0b0d] shadow-[inset_0_1px_1px_#ffffff08] [transition:background_150ms_ease,_border-color_150ms_ease,_transform_150ms_ease] hover:border-[#a8a8b0] hover:bg-[#18181c] active:scale-90 data-checked:bg-[#dddde3] data-checked:border-[#dddde3] data-checked:text-[#202024] data-checked:shadow-[0_1px_3px_#0004] focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#666670] focus-visible:outline-offset-4 focus-visible:shadow-none [&_[data-slot=checkbox-indicator]]:[animation:check-in_160ms_ease-out] [&_[data-slot=checkbox-indicator]_svg]:w-3 [&_[data-slot=checkbox-indicator]_svg]:h-3 [&_[data-slot=checkbox-indicator]_svg]:stroke-[2.5] focus-visible:ring-0 dark:bg-[#0b0b0d] dark:data-checked:bg-[#dddde3]',
        )}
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
      className={cn(
        'completion-date self-start text-[13px] leading-[20px] text-primary py-0.5 px-1.5 bg-[#8a95ff10] rounded-[4px] mt-2.5 mr-0.25 mb-0 ml-3 whitespace-nowrap tabular-nums max-[700px]:text-xs max-[700px]:pt-0.25 max-[700px]:pr-1 max-[700px]:pb-0.25 max-[700px]:pl-1 max-[700px]:mt-2.75 max-[700px]:mr-0 max-[700px]:mb-0 max-[700px]:ml-1.5',
      )}
      title={`Completed ${task.completedDate}`}
    >
      {completionLabel(task.completedDate)}
    </span>
  ) : null;
}
function DropGuide({ plan }: { plan: DropPlan }) {
  return (
    <output
      className={cn(
        'drop-guide absolute inset-x-0 top-[-1px] z-10 pointer-events-none pl-[calc(var(--depth)*var(--indent)_+_3px)] h-0.5',
      )}
      style={{ '--depth': plan.depth } as React.CSSProperties}
      data-drop-depth={plan.depth}
      data-drop-parent={plan.parentId ?? 'root'}
    >
      <span
        className={cn(
          'drop-guide-line block h-0.5 bg-[#b5b5c0] relative shadow-[0_0_0_2px_#000]',
        )}
      />
      <span
        className={cn(
          'drop-guide-label absolute right-1 bottom-1.25 max-w-[min(65%,_360px)] overflow-hidden text-ellipsis whitespace-nowrap py-1 px-1.75 rounded-[4px] bg-[#26262c] text-[#e8e8ed] text-xs leading-[1.4] shadow-[0_2px_8px_#0009]',
        )}
      >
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
      className={cn(
        `task-row relative min-h-11 pl-[calc(var(--depth)*var(--indent))] border-b border-b-[var(--line)] bg-black gap-0 hover:bg-[#08080a] [&.dragging]:opacity-18 [&.dragging]:pointer-events-none max-[700px]:min-h-10.5 group flex items-start ${task.completedAt ? 'finished [&_.task-label]:line-through [&_.task-label]:text-[#7d7d86] [&_.task-label]:decoration-[#696972]' : ''} ${ghost ? 'dragging' : ''}`,
      )}
      style={{ '--depth': depth } as React.CSSProperties}
      data-task-id={task.id}
      data-depth={depth}
    >
      <Complete task={task} toggle={() => toggle(task)} />
      {task.assignedDate && (
        <span
          className={cn(
            `assigned-date text-[13px] leading-[23px] text-[#a3a3ab] pt-2.5 pr-2.5 pb-0 pl-0 whitespace-nowrap tabular-nums [&.today-date]:text-primary max-[700px]:pt-2.5 max-[700px]:pr-1.75 max-[700px]:pb-0 max-[700px]:pl-0 max-[700px]:text-xs shrink-0 ${task.assignedDate === dateKey(new Date()) ? 'today-date' : ''}`,
          )}
        >
          {completionLabel(task.assignedDate)}
        </span>
      )}
      <button
        className={cn(
          'task-body pt-2.75 pr-2 pb-2.75 pl-0 leading-[1.45] cursor-grab touch-pan-y select-none self-stretch active:cursor-grabbing focus:outline-none [&:focus-visible_.task-label]:underline [&:focus-visible_.task-label]:decoration-[#85858e] [&:focus-visible_.task-label]:underline-offset-[5px] max-[700px]:py-2.5 flex min-w-0 flex-1 items-center gap-2.5 text-left',
        )}
        {...attributes}
        {...listeners}
        onClick={() => open(task.id)}
        aria-label={`Open ${task.title || 'untitled task'}`}
      >
        <span
          className={cn(
            'task-label text-base max-w-[95ch] max-[700px]:text-base whitespace-pre-wrap break-words',
          )}
        >
          {task.title || 'Untitled task'}
        </span>
        {task.notes && (
          <StickyNote
            size={12}
            className={cn(
              'note-indicator text-[#74747e] max-[700px]:hidden shrink-0',
            )}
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
    <div
      className={cn(
        `task-input border-b border-b-[var(--line)] pl-8.75 min-h-11 [&_textarea]:w-full [&_textarea]:pt-2.75 [&_textarea]:pr-0 [&_textarea]:pb-2.75 [&_textarea]:pl-0 [&_textarea]:text-base [&_textarea]:leading-[1.45] [&_textarea]:min-h-10.75 [&_textarea]:outline-none [&_textarea::placeholder]:text-[#797983] focus-within:border-b-[#62626d] max-[700px]:pl-7.5 max-[700px]:min-h-10.5 max-[700px]:[&_textarea]:min-h-10.25 max-[700px]:[&_textarea]:py-2.5 ${className}`,
      )}
    >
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
      className={cn(
        `task-section relative ${someday ? 'someday mt-9 [&_h2]:text-[21px] [&_h2]:leading-[1.3] [&_h2]:mt-0 [&_h2]:mr-0 [&_h2]:mb-3 [&_h2]:ml-0 [&_h2]:tracking-[-0.5px] [&_.task-rows]:border-t [&_.task-rows]:border-t-[#45454d] max-[700px]:mt-7 max-[700px]:[&_h2]:text-xl max-[700px]:[&_h2]:mb-2.75' : 'this-week border-t border-t-[#85858c]'}`,
      )}
      aria-label={someday ? 'Some day' : 'Weekly tasks'}
    >
      {someday && (
        <h2 className={cn('font-semibold tracking-tight')}>Some day</h2>
      )}
      <div className={cn('task-rows relative [&>.drop-guide]:top-auto')}>
        <SortableContext
          items={rows.map((r) => r.task.id)}
          strategy={verticalListSortingStrategy}
        >
          {rows.map(({ task, depth }) => (
            <div key={task.id} className={cn('relative')}>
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
              className={cn(
                'blank-line h-11 w-full block cursor-text border-b border-b-[var(--line)] focus-visible:outline-offset-[-2px] max-[700px]:h-10.5',
              )}
              onClick={() =>
                inputRef.current?.querySelector('textarea')?.focus()
              }
            />
          ))}
      </div>
    </section>
  );
}
