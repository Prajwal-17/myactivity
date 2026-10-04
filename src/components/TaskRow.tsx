import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { Checkbox } from '@/src/components/ui/checkbox';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/src/components/ui/collapsible';
import { APP_TIME_ZONE, formatTime, taskDateLabel } from '@/src/lib/dates';
import { projectText } from '@/src/lib/project-colors';
import type { HierarchyTarget } from '@/src/lib/task-hierarchy';
import { useStore } from '@/src/store';
import type { Task } from '@/src/types';
import { useSortable } from '@dnd-kit/sortable';
import { motion } from 'motion/react';
import {
  Check,
  ChevronDown,
  FileText,
  Hash,
  Inbox,
  ListChecks,
  Plus,
  X,
  Robot,
} from '@/src/components/ui/icons';
import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import { DropIndicator } from './DropIndicator';
import { SubtaskList } from './SubtaskList';
import { TaskActions } from './TaskActions';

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
}) {
  const { projects, updateTask, busy } = useStore();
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
    ? '[--subtask-drop-left:-54px] [--subtask-drop-right:-32px] max-[760px]:[--subtask-drop-left:-48px] max-[760px]:[--subtask-drop-right:-29px]'
    : '[--subtask-drop-left:-54px] [--subtask-drop-right:-32px] max-[760px]:[--subtask-drop-left:-46px] max-[760px]:[--subtask-drop-right:-29px]';
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } =
    useSortable({
      id: task.id,
      disabled: !draggable || busy || completing,
      data: { kind: 'task', title: task.title },
    });
  // Let parent-row surfaces start a drag while controls and scrollable children
  // retain their own click, selection, and touch-scrolling behavior.
  const canDragFrom = (event: SyntheticEvent) =>
    draggable &&
    !busy &&
    !completing &&
    event.target instanceof Element &&
    !event.target.closest('[data-no-drag]');
  async function addQuickSubtask() {
    const title = quickSubtask.trim();
    if (!title || busy) return;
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
    if (busy || completing) return;
    setCompleting(true);
    await onComplete();
    setCompleting(false);
  }
  return (
    <Collapsible open={expanded} onOpenChange={setExpanded} asChild>
      <motion.div
        ref={setNodeRef}
        style={{ opacity: isDragging ? 0.3 : 1 }}
        data-task-id={task.id}
        className={`sortable-task relative ${className} ${subtaskDropInsets} ${draggable ? 'task-draggable [&_.task-main]:[user-select:none] [&_.task-main]:[-webkit-touch-callout:none]' : ''}`}
        onMouseDown={(event) => {
          if (canDragFrom(event)) listeners?.onMouseDown?.(event);
        }}
        onTouchStart={(event) => {
          if (canDragFrom(event)) listeners?.onTouchStart?.(event);
        }}
      >
        {line && <DropIndicator edge={line} />}
        <div
          className={`task-row relative grid min-h-[44px] items-start gap-2 border-b border-border py-2 min-[761px]:[&:hover_.task-actions-desktop]:pointer-events-auto min-[761px]:[&:hover_.task-actions-desktop]:opacity-100 min-[761px]:[&:hover_.task-meta]:pointer-events-none min-[761px]:[&:hover_.task-meta]:opacity-0 min-[761px]:[&:focus-within_.task-actions-desktop]:pointer-events-auto min-[761px]:[&:focus-within_.task-actions-desktop]:opacity-100 min-[761px]:[&:focus-within_.task-meta]:pointer-events-none min-[761px]:[&:focus-within_.task-meta]:opacity-0 max-[760px]:min-h-[44px] max-[760px]:gap-[5px] max-[760px]:py-2 [&_>_.task-check]:mt-[5px] ${board ? 'grid-cols-[18px_minmax(0,_1fr)_24px]' : compact ? (task.subtasks.length ? 'grid-cols-[20px_18px_minmax(0,_1fr)_24px]' : 'grid-cols-[18px_minmax(0,_1fr)_24px]') : 'grid-cols-[20px_18px_minmax(0,_1fr)_0px] max-[760px]:grid-cols-[18px_18px_minmax(0,_1fr)_28px]'} ${task.done ? 'task-done [&_.task-name]:[text-decoration:line-through] [&_.task-name]:text-muted-foreground' : ''}`}
        >
          {!board && (!compact || task.subtasks.length > 0) && (
            <div className="task-toggle-slot w-[20px] h-[26px] grid [place-items:center] [&_.parent-collapse]:w-[24px] [&_.parent-collapse]:h-[26px] max-[760px]:w-[18px]">
              {task.subtasks.length > 0 && (
                <CollapsibleTrigger asChild>
                  <Button
                    data-no-drag
                    variant="ghost"
                    size="icon"
                    className="parent-collapse w-[26px] h-[26px] p-[0] shrink-[0] text-muted-foreground [&_svg]:[transition:transform_150ms_ease] [&[data-state=closed]_svg]:[transform:rotate(-90deg)] max-[760px]:w-[28px] max-[760px]:h-[28px]"
                    aria-label={`${expanded ? 'Collapse' : 'Expand'} task: ${task.title}`}
                  >
                    <ChevronDown size={16} />
                  </Button>
                </CollapsibleTrigger>
              )}
            </div>
          )}
          <Checkbox
            data-no-drag
            className={`task-check w-[18px] h-[18px] rounded-[50%] mt-[4px] relative border-[color:var(--control-border)] shadow-[none] [&::before]:[content:''] [&::before]:absolute [&::before]:inset-[-5px] [&:hover]:border-[color:var(--primary-text)] [&[data-state=checked]]:bg-primary [&[data-state=checked]]:border-[color:var(--primary)] [&.is-completing]:opacity-[1] [&.is-completing_svg]:[stroke-dasharray:30] [&.is-completing_svg]:[animation:check-draw_0.16s_ease-out_both] min-w-[18px] shrink-[0] [&_svg]:w-[12px] [&_svg]:h-[12px] [&_svg]:stroke-[2.2] [&[data-state=checked]]:text-primary-foreground ${completing ? 'is-completing' : ''}`}
            checked={task.done || completing}
            aria-label={`${task.done ? 'Reopen' : 'Complete'} task: ${task.title}`}
            onCheckedChange={() => void handleComplete()}
            disabled={busy || completing || !!task.cancelledAt}
            aria-busy={completing}
          />
          <div className="task-body flex-1 min-w-0">
            <div className="task-heading flex min-h-7 items-start gap-1.5 max-[760px]:flex-col max-[760px]:gap-0">
              <Button
                ref={setActivatorNodeRef}
                {...(draggable ? attributes : {})}
                onKeyDown={(event) => {
                  if (draggable) listeners?.onKeyDown?.(event);
                }}
                aria-label={`Task: ${task.title}`}
                variant="ghost"
                style={{ cursor: isDragging ? 'grabbing' : undefined }}
                className="task-main h-auto min-h-7 min-w-0 flex-1 justify-start gap-1.5 whitespace-normal rounded-sm bg-transparent p-0 text-left font-normal hover:bg-transparent dark:hover:bg-transparent hover:text-[var(--primary-text)]"
                onClick={() => {
                  if (!isDragging) onEdit();
                }}
              >
                <span className="task-name max-w-full text-[16px] font-[475] leading-[1.5] text-foreground [overflow-wrap:anywhere] [transition:color_0.15s] max-[760px]:whitespace-normal max-[760px]:text-[16px]">
                  {task.title}
                </span>
                {task.aiAgent && (
                  <span
                    className="inline-flex shrink-0 items-center gap-1 rounded bg-[var(--primary-soft)] px-1.5 py-0.5 text-[10px] text-[var(--primary-text)]"
                    title="For an AI agent"
                  >
                    <Robot className="size-3" aria-hidden="true" />
                    AI agent
                  </span>
                )}
                {task.cancelledAt && (
                  <span className="text-xs text-muted-foreground">
                    Won’t do
                  </span>
                )}
                {task.notes.trim() && (
                  <FileText
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground"
                  />
                )}
              </Button>
              <div className="task-meta ml-auto flex min-h-7 shrink-0 items-center gap-3 pl-3 text-[12px] transition-opacity duration-100 motion-reduce:transition-none max-[760px]:ml-0 max-[760px]:min-h-5 max-[760px]:max-w-full max-[760px]:flex-row max-[760px]:flex-wrap max-[760px]:items-center max-[760px]:gap-x-2 max-[760px]:gap-y-0 max-[760px]:pl-0">
                {task.date && (
                  <span className="task-date whitespace-nowrap text-[12px] leading-7 text-[var(--primary-text)] max-[760px]:text-[12px] max-[760px]:leading-5">
                    {taskDateLabel(task.date)}
                    {task.time ? ` · ${formatTime(task.time)}` : ''}
                  </span>
                )}
                {project ? (
                  <span
                    className={`project-tag inline-flex max-w-36 items-center gap-1 truncate text-[12px] leading-7 text-muted-foreground max-[760px]:max-w-24 max-[760px]:text-[12px] max-[760px]:leading-5 [&_svg]:size-3 ${projectText[project.color as keyof typeof projectText] || ''}`}
                  >
                    <Hash size={12} />
                    {project.name}
                  </span>
                ) : (
                  <span className="project-tag inline-flex max-w-36 items-center gap-1 truncate text-[12px] leading-7 text-muted-foreground max-[760px]:max-w-24 max-[760px]:text-[12px] max-[760px]:leading-5 [&_svg]:size-3 ">
                    <Inbox size={12} />
                    Someday
                  </span>
                )}
                {board && task.subtasks.length > 0 && (
                  <span
                    className="inline-flex shrink-0 items-center gap-1 text-[12px] leading-7 text-muted-foreground [&_svg]:size-3"
                    aria-label={`${completedSubtasks} of ${task.subtasks.length} subtasks completed`}
                    title={`${completedSubtasks} of ${task.subtasks.length} subtasks completed`}
                  >
                    <ListChecks aria-hidden="true" />
                    <span className="tabular-nums">
                      {completedSubtasks}/{task.subtasks.length}
                    </span>
                  </span>
                )}
              </div>
            </div>
            {addingSubtask && (
              <div
                data-no-drag
                className="mt-1 flex min-h-9 items-center gap-1.5 border-y border-border/70 text-muted-foreground"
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
                  className="h-9 min-w-0 flex-1 rounded-none border-0 bg-transparent! px-0 text-[14px]! shadow-none focus-visible:border-0 focus-visible:ring-0"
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
                    disabled={busy}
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
            {task.done && task.completedAt && (
              <div
                className="flex items-center gap-1.5 pb-1 text-[12px] text-muted-foreground"
                title={new Date(task.completedAt).toLocaleString(undefined, {
                  timeZone: APP_TIME_ZONE,
                  hour12: true,
                })}
              >
                <Check
                  className="size-3 text-[var(--project-green)]"
                  aria-hidden="true"
                />
                <span>
                  Completed{' '}
                  {new Intl.DateTimeFormat(undefined, {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit',
                    hour12: true,
                    timeZone: APP_TIME_ZONE,
                  }).format(new Date(task.completedAt))}
                </span>
              </div>
            )}
            {!board && task.subtasks.length > 0 && (
              <CollapsibleContent
                data-no-drag
                className="inline-subtasks mt-[3px]"
              >
                <section
                  aria-label={`Subtasks for ${task.title}`}
                  className="max-w-full"
                >
                  <SubtaskList
                    items={task.subtasks}
                    parentId={task.id}
                    dropHint={childHint && !parentLine ? childHint : null}
                    disabled={busy}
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
