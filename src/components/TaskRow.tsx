import { TaskSchedule } from './TaskSchedule';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { Checkbox } from '@/src/components/ui/checkbox';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/src/components/ui/collapsible';
import { formatTime, taskDateLabel } from '@/src/lib/dates';
import { projectText } from '@/src/lib/project-colors';
import type { HierarchyTarget } from '@/src/lib/task-hierarchy';
import { useStore } from '@/src/store';
import type { Task } from '@/src/types';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { motion } from 'motion/react';
import {
  ChevronDown,
  FileText,
  Paperclip,
  Hash,
  Inbox,
  ListChecks,
  Plus,
  X,
} from '@/src/components/ui/icons';
import { useEffect, useRef, useState } from 'react';
import { DropIndicator } from './DropIndicator';
import { SubtaskList } from './SubtaskList';
import { TaskActions } from './TaskActions';
import { TaskCompletionTime } from './TaskCompletionTime';

export function TaskRow({
  task,
  onEdit,
  onComplete,
  draggable,
  compact = false,
  board = false,
  dropHint = null,
  className = '',
  subtasksExpanded,
  hideProject = false,
  hideDate = false,
  hideCompletedSubtasks = false,
}: {
  task: Task;
  onEdit: () => void;
  onComplete: () => Promise<void>;
  draggable: boolean;
  compact?: boolean;
  board?: boolean;
  dropHint?: HierarchyTarget | null;
  className?: string;
  subtasksExpanded?: boolean;
  hideProject?: boolean;
  hideDate?: boolean;
  hideCompletedSubtasks?: boolean;
}) {
  const { projects, updateTask } = useStore();
  const hasAttachments = useStore(
    (state) => state.hasAttachments[task.id] ?? false,
  );
  const project = projects.find((p) => p.id === task.projectId);
  const [completing, setCompleting] = useState(false);
  const [expanded, setExpanded] = useState(subtasksExpanded ?? true);
  const [addingSubtask, setAddingSubtask] = useState(false);
  const [quickSubtask, setQuickSubtask] = useState('');
  const quickSubtaskInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (addingSubtask) quickSubtaskInput.current?.focus();
  }, [addingSubtask]);
  const completedSubtasks = task.subtasks.filter(
    (subtask) => subtask.done,
  ).length;
  const visibleSubtasks = hideCompletedSubtasks
    ? task.subtasks.filter((subtask) => !subtask.done)
    : task.subtasks;
  const taskHint =
    dropHint?.kind === 'task' && dropHint.taskId === task.id
      ? dropHint.placement
      : null;
  const childHint =
    dropHint?.kind === 'subtask' && dropHint.taskId === task.id
      ? dropHint
      : null;
  const parentLine =
    childHint?.placement === 'before-parent'
      ? 'before'
      : childHint?.placement === 'after-parent'
        ? 'after'
        : null;
  const line =
    parentLine ||
    (taskHint === 'before' || taskHint === 'after' ? taskHint : null);
  const subtaskDropInsets = compact
    ? '[--subtask-drop-left:-50px] [--subtask-drop-right:-32px] max-[760px]:[--subtask-drop-left:-44px] max-[760px]:[--subtask-drop-right:-29px]'
    : '[--subtask-drop-left:-50px] [--subtask-drop-right:-32px] max-[760px]:[--subtask-drop-left:-42px] max-[760px]:[--subtask-drop-right:-29px]';
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: task.id,
    disabled: !draggable || completing,
    data: { kind: 'task', title: task.title },
  });
  async function addQuickSubtask() {
    const title = quickSubtask.trim();
    if (!title) return;
    setQuickSubtask('');
    setExpanded(true);
    if (
      !(await updateTask(task.id, {
        subtasks: [
          ...task.subtasks,
          { id: crypto.randomUUID(), title, done: false },
        ],
      }))
    )
      setQuickSubtask(title);
    quickSubtaskInput.current?.focus();
  }
  async function handleComplete() {
    if (completing) return;
    setCompleting(true);
    await onComplete();
    setCompleting(false);
  }
  return (
    <Collapsible open={expanded} onOpenChange={setExpanded} asChild>
      <motion.div
        ref={setNodeRef}
        style={{
          transform: CSS.Transform.toString(transform),
          transition,
          opacity: isDragging ? 0.3 : 1,
        }}
        data-task-id={task.id}
        className={`sortable-task relative ${className} ${subtaskDropInsets} ${draggable ? 'task-draggable [&_.task-main]:[user-select:none] [&_.task-main]:[-webkit-touch-callout:none]' : ''}`}
      >
        {line && <DropIndicator edge={line} />}
        <div
          className={`task-row relative grid min-h-11 items-start border-b border-border py-2 max-[760px]:min-h-[52px] max-[760px]:py-2.5 min-[761px]:[&:hover_.task-actions-desktop]:pointer-events-auto min-[761px]:[&:hover_.task-actions-desktop]:opacity-100 min-[761px]:[&:hover_.task-meta]:pointer-events-none min-[761px]:[&:hover_.task-meta]:opacity-0 min-[761px]:[&:focus-within_.task-actions-desktop]:pointer-events-auto min-[761px]:[&:focus-within_.task-actions-desktop]:opacity-100 min-[761px]:[&:focus-within_.task-meta]:pointer-events-none min-[761px]:[&:focus-within_.task-meta]:opacity-0 ${board ? 'gap-2 max-[760px]:gap-[5px] [&_>_.task-check]:mt-[4px]' : 'gap-1.5 max-[760px]:gap-1.5 [&_>_.task-check]:mt-[2px]'} ${board ? 'grid-cols-[18px_minmax(0,_1fr)] max-[760px]:grid-cols-[18px_minmax(0,_1fr)]' : compact ? (task.subtasks.length ? 'grid-cols-[18px_18px_minmax(0,_1fr)] max-[760px]:grid-cols-[16px_18px_minmax(0,_1fr)]' : 'grid-cols-[18px_minmax(0,_1fr)] max-[760px]:grid-cols-[18px_minmax(0,_1fr)]') : 'grid-cols-[18px_18px_minmax(0,_1fr)] max-[760px]:grid-cols-[16px_18px_minmax(0,_1fr)]'} ${task.done ? 'task-done [&_.task-name]:[text-decoration:line-through] [&_.task-name]:text-muted-foreground' : ''}`}
        >
          {!board && (!compact || visibleSubtasks.length > 0) && (
            <div className="task-toggle-slot grid h-[22px] w-[18px] [place-items:center] max-[760px]:w-[16px] [&_.parent-collapse]:h-[22px] [&_.parent-collapse]:w-[22px]">
              {visibleSubtasks.length > 0 && (
                <CollapsibleTrigger asChild>
                  <Button
                    data-no-drag
                    variant="ghost"
                    size="icon"
                    className="parent-collapse h-[22px] w-[22px] shrink-[0] p-[0] text-muted-foreground max-[760px]:h-[24px] max-[760px]:w-[24px] [&_svg]:[transition:transform_150ms_ease] [&[data-state=closed]_svg]:[transform:rotate(-90deg)]"
                    aria-label={`${expanded ? 'Collapse' : 'Expand'} task: ${task.title}`}
                  >
                    <ChevronDown size={14} />
                  </Button>
                </CollapsibleTrigger>
              )}
            </div>
          )}
          <Checkbox
            data-no-drag
            className={`task-check relative mt-[2px] h-[18px] w-[18px] min-w-[18px] shrink-[0] rounded-[4px] shadow-[none] [&::before]:[content:''] [&::before]:absolute [&::before]:inset-[-5px] [&.is-completing]:opacity-[1] [&.is-completing_svg]:[stroke-dasharray:30] [&.is-completing_svg]:[animation:check-draw_0.16s_ease-out_both] [&_svg]:h-[12px] [&_svg]:w-[12px] [&_svg]:stroke-[2.4] ${completing ? 'is-completing' : ''}`}
            checked={task.done || completing}
            aria-label={`${task.done ? 'Reopen' : 'Complete'} task: ${task.title}`}
            onCheckedChange={() => void handleComplete()}
            disabled={completing}
            aria-busy={completing}
          />
          <div className="task-body flex-1 min-w-0">
            <div className="task-heading flex min-h-6 items-start gap-1">
              <Button
                ref={setActivatorNodeRef}
                {...(draggable ? attributes : {})}
                {...(draggable ? listeners : {})}
                data-task-main
                aria-label={`Task: ${task.title}`}
                aria-description={
                  [
                    task.notes.trim() ? 'Has a description' : '',
                    hasAttachments ? 'Has attachments' : '',
                  ]
                    .filter(Boolean)
                    .join('. ') || undefined
                }
                variant="ghost"
                className={`task-main h-auto min-h-6 min-w-0 flex-1 items-start justify-start gap-1 whitespace-normal rounded-sm bg-transparent p-0 text-left font-normal hover:bg-transparent dark:hover:bg-transparent hover:text-primary-text [touch-action:pan-y] ${draggable ? 'active:cursor-grabbing' : ''} ${isDragging ? 'cursor-grabbing' : ''}`}
                onClick={() => {
                  if (!isDragging) onEdit();
                }}
              >
                <span
                  className={`task-title-line min-w-0 max-w-full leading-[22px] tracking-normal [overflow-wrap:anywhere] max-[760px]:whitespace-normal ${board ? 'text-[14px]' : 'text-[15px]'}`}
                >
                  <span className="task-name font-[450] text-foreground [transition:color_0.15s]">
                    {task.title}
                  </span>
                  {task.done && task.completedAt !== null && (
                    <span className={board ? '' : 'max-[760px]:hidden'}>
                      <TaskCompletionTime completedAt={task.completedAt} />
                    </span>
                  )}
                  {task.notes.trim() && (
                    <span
                      aria-hidden="true"
                      title="Description"
                      className="ml-1 inline-grid size-5 shrink-0 place-items-center rounded-[5px] bg-primary-soft align-middle text-primary-text"
                    >
                      <FileText className="size-3.5" />
                    </span>
                  )}
                  {hasAttachments && (
                    <span
                      aria-hidden="true"
                      title="Attachments"
                      className="ml-1 inline-grid size-5 shrink-0 place-items-center rounded-[5px] bg-secondary align-middle text-secondary-foreground"
                    >
                      <Paperclip className="size-3.5" />
                    </span>
                  )}
                </span>
              </Button>
              <div
                className={`task-meta ml-auto flex min-h-6 shrink-0 items-center gap-2 pl-2 text-[12px] transition-opacity duration-100 motion-reduce:transition-none ${board ? 'max-[760px]:ml-0 max-[760px]:min-h-5 max-[760px]:max-w-full max-[760px]:flex-row max-[760px]:flex-wrap max-[760px]:items-center max-[760px]:gap-x-2 max-[760px]:gap-y-0 max-[760px]:pl-0' : 'max-[760px]:min-h-5 max-[760px]:flex-nowrap max-[760px]:items-center max-[760px]:gap-x-2 max-[760px]:gap-y-0 max-[760px]:pt-[2px]'}`}
              >
                {!board && task.done && task.completedAt !== null && (
                  <span className="min-[761px]:hidden">
                    <TaskCompletionTime completedAt={task.completedAt} />
                  </span>
                )}
                {task.date && (!hideDate || task.time) && (
                  <TaskSchedule task={task}>
                    <Button
                      type="button"
                      data-no-drag
                      variant="ghost"
                      aria-label={`Change scheduled date for ${task.title}`}
                      className="h-6 whitespace-nowrap rounded-md bg-primary-soft px-1.5 text-[12px] leading-6 text-primary-text tabular-nums max-[760px]:text-[12px] max-[760px]:leading-5 hover:bg-primary-soft dark:hover:bg-primary-soft"
                    >
                      {hideDate
                        ? formatTime(task.time!)
                        : `${taskDateLabel(task.date)}${task.time ? ` · ${formatTime(task.time)}` : ''}`}
                    </Button>
                  </TaskSchedule>
                )}
                {!hideProject &&
                  (project ? (
                    <span
                      className={`project-tag inline-flex max-w-36 items-center gap-1 truncate text-[12px] leading-6 text-muted-foreground max-[760px]:max-w-24 max-[760px]:text-[12px] max-[760px]:leading-5 [&_svg]:size-3 ${projectText[project.color as keyof typeof projectText] || ''}`}
                    >
                      <Hash size={12} />
                      {project.name}
                    </span>
                  ) : (
                    <span className="project-tag inline-flex max-w-36 items-center gap-1 truncate text-[12px] leading-6 text-muted-foreground max-[760px]:max-w-24 max-[760px]:text-[12px] max-[760px]:leading-5 [&_svg]:size-3 ">
                      <Inbox size={12} />
                      Someday
                    </span>
                  ))}
                {board && visibleSubtasks.length > 0 && (
                  <span
                    className="inline-flex shrink-0 items-center gap-1 text-[12px] leading-6 text-muted-foreground [&_svg]:size-3"
                    aria-label={`${hideCompletedSubtasks ? 0 : completedSubtasks} of ${visibleSubtasks.length} subtasks completed`}
                    title={`${hideCompletedSubtasks ? 0 : completedSubtasks} of ${visibleSubtasks.length} subtasks completed`}
                  >
                    <ListChecks aria-hidden="true" />
                    <span className="tabular-nums">
                      {hideCompletedSubtasks ? 0 : completedSubtasks}/
                      {visibleSubtasks.length}
                    </span>
                  </span>
                )}
              </div>
            </div>
            {addingSubtask && (
              <div
                data-no-drag
                className="mt-1 flex min-h-8 items-center gap-1.5 border-y border-border/70 text-muted-foreground"
              >
                <Plus className="size-3.5 shrink-0" aria-hidden="true" />
                <Input
                  ref={quickSubtaskInput}
                  name={`quick-subtask-${task.id}`}
                  value={quickSubtask}
                  maxLength={300}
                  autoComplete="off"
                  placeholder="Add a subtask"
                  aria-label={`New subtask for ${task.title}`}
                  className="h-8 min-w-0 flex-1 rounded-none border-0 bg-transparent! px-0 text-[14px]! shadow-none focus-visible:border-0 focus-visible:ring-0"
                  onChange={(event) => setQuickSubtask(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      event.stopPropagation();
                      void addQuickSubtask();
                    }
                    if (event.key === 'Escape') {
                      event.preventDefault();
                      setQuickSubtask('');
                      setAddingSubtask(false);
                    }
                  }}
                />
                {quickSubtask.trim() && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-primary-text hover:text-primary-text"
                    disabled={false}
                    onClick={() => void addQuickSubtask()}
                  >
                    Add
                  </Button>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-8 shrink-0 text-muted-foreground"
                  aria-label="Close subtask entry"
                  onClick={() => {
                    setQuickSubtask('');
                    setAddingSubtask(false);
                  }}
                >
                  <X className="size-3.5" />
                </Button>
              </div>
            )}
            {!board && visibleSubtasks.length > 0 && (
              <CollapsibleContent
                data-no-drag
                className="inline-subtasks mt-[2px]"
              >
                <section
                  aria-label={`Subtasks for ${task.title}`}
                  className="max-w-full"
                >
                  <SubtaskList
                    items={task.subtasks}
                    parentId={task.id}
                    dropHint={childHint && !parentLine ? childHint : null}
                    disabled={false}
                    hideCompleted={hideCompletedSubtasks}
                    onChange={(subtasks) =>
                      void updateTask(task.id, { subtasks })
                    }
                  />
                </section>
              </CollapsibleContent>
            )}
          </div>
          <TaskActions
            task={task}
            onEdit={onEdit}
            onAddSubtask={() => {
              setExpanded(true);
              setAddingSubtask(true);
            }}
          />
          {taskHint === 'inside' && (
            <DropIndicator edge="after" indent="inside" />
          )}
        </div>
      </motion.div>
    </Collapsible>
  );
}
