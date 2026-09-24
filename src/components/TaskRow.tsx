import { Button } from '@/src/components/ui/button';
import { Checkbox } from '@/src/components/ui/checkbox';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/src/components/ui/collapsible';
import { dateLabel } from '@/src/lib/dates';
import { projectText } from '@/src/lib/project-colors';
import type { HierarchyTarget } from '@/src/lib/task-hierarchy';
import { useStore } from '@/src/store';
import type { Task } from '@/src/types';
import { useSortable } from '@dnd-kit/sortable';
import {
  Check,
  ChevronDown,
  CornerDownRight,
  FileText,
  Hash,
  Inbox,
  ListChecks,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useState, type SyntheticEvent } from 'react';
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
}: {
  task: Task;
  onEdit: () => void;
  onComplete: () => Promise<void>;
  draggable: boolean;
  compact?: boolean;
  board?: boolean;
  dropHint?: HierarchyTarget | null;
  className?: string;
}) {
  const { projects, updateTask, busy } = useStore();
  const project = projects.find((p) => p.id === task.projectId);
  const [completing, setCompleting] = useState(false);
  const [expanded, setExpanded] = useState(true);
  const completedSubtasks = task.subtasks.filter(
    (subtask) => subtask.done,
  ).length;
  const reduceMotion = useReducedMotion();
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
  async function handleComplete() {
    if (busy || completing) return;
    if (!task.done) {
      setCompleting(true);
      if (!reduceMotion)
        await new Promise((resolve) => setTimeout(resolve, 180));
    }
    await onComplete();
    setCompleting(false);
  }
  return (
    <Collapsible open={expanded} onOpenChange={setExpanded} asChild>
      <motion.div
        ref={setNodeRef}
        initial={{ opacity: 0, transform: 'translateY(4px)' }}
        animate={{
          opacity: isDragging ? 0.3 : 1,
          transform: 'translateY(0px)',
        }}
        exit={
          reduceMotion
            ? { opacity: 0, transition: { duration: 0.12 } }
            : {
                opacity: 0,
                transform: 'translateY(-3px)',
                transition: { duration: 0.12 },
              }
        }
        data-task-id={task.id}
        className={`sortable-task relative ${className} ${draggable ? 'task-draggable [&_.task-row]:cursor-grab [&_.task-main]:cursor-grab [&_.task-main]:[user-select:none] [&_.task-main]:[-webkit-touch-callout:none] [&:active_.task-main]:[cursor:grabbing]' : ''}`}
        onMouseDown={(event) => {
          if (canDragFrom(event)) listeners?.onMouseDown?.(event);
        }}
        onTouchStart={(event) => {
          if (canDragFrom(event)) listeners?.onTouchStart?.(event);
        }}
      >
        {line && <DropIndicator edge={line} />}
        <div
          className={`task-row grid gap-[8px] [align-items:start] min-h-[44px] p-[8px_0] [border-bottom:1px_solid_var(--border)] relative [&:hover_.task-edit]:opacity-[1] [&:focus-within_.task-edit]:opacity-[1] max-[760px]:gap-[5px] max-[760px]:p-[8px_0] [&_>_.task-check]:mt-[5px] max-[760px]:min-h-[44px] ${board ? 'grid-cols-[18px_minmax(0,_1fr)_24px]' : compact ? (task.subtasks.length ? 'grid-cols-[20px_18px_minmax(0,_1fr)_24px]' : 'grid-cols-[18px_minmax(0,_1fr)_24px]') : 'grid-cols-[20px_18px_minmax(0,_1fr)_24px] max-[760px]:grid-cols-[18px_18px_minmax(0,_1fr)_24px]'} ${task.done ? 'task-done [&_.task-name]:[text-decoration:line-through] [&_.task-name]:text-muted-foreground' : ''}`}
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
            disabled={busy || completing}
            aria-busy={completing}
          />
          <div className="task-body flex-1 min-w-0">
            <div className="task-heading flex min-h-7 items-start gap-1.5">
              <Button
                ref={setActivatorNodeRef}
                {...(draggable ? attributes : {})}
                onKeyDown={(event) => {
                  if (draggable) listeners?.onKeyDown?.(event);
                }}
                aria-label={`Task: ${task.title}`}
                variant="ghost"
                className="task-main h-auto min-h-7 min-w-0 flex-1 justify-start gap-1.5 whitespace-normal rounded-sm bg-transparent p-0 text-left font-normal hover:bg-transparent dark:hover:bg-transparent hover:text-[var(--primary-text)]"
                onClick={() => {
                  if (!isDragging) onEdit();
                }}
              >
                <span className="task-name text-[15px] font-[450] leading-[1.5] text-foreground [overflow-wrap:anywhere] max-w-[100%] [transition:color_0.15s] max-[760px]:text-[15px] max-[760px]:[white-space:normal]">
                  {task.title}
                </span>
                {task.notes.trim() && (
                  <FileText
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground"
                  />
                )}
              </Button>
              <div className="task-meta ml-auto flex min-h-7 shrink-0 items-center gap-3 pl-3 text-[12px] max-[760px]:max-w-24 max-[760px]:flex-col max-[760px]:items-end max-[760px]:gap-0 max-[760px]:pl-1">
                {task.date && (
                  <span className="task-date whitespace-nowrap text-[12px] leading-7 text-[var(--primary-text)] max-[760px]:text-[12px] max-[760px]:leading-5">
                    {dateLabel(task.date)}
                    {task.time ? ` · ${task.time}` : ''}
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
                    Inbox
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
            {task.done && task.completedAt && (
              <div
                className="flex items-center gap-1.5 pb-1 text-[12px] text-muted-foreground"
                title={new Date(task.completedAt).toLocaleString()}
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
                  }).format(new Date(task.completedAt))}
                </span>
              </div>
            )}
            {!board && task.subtasks.length > 0 && (
              <CollapsibleContent
                data-no-drag
                className="inline-subtasks mt-[3px]"
              >
                <div
                  role="region"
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
                </div>
              </CollapsibleContent>
            )}
          </div>
          <TaskActions task={task} onEdit={onEdit} />
          {taskHint === 'inside' && (
            <>
              <DropIndicator edge="after" />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 right-2 z-30 flex max-w-[75%] translate-y-1/2 items-center gap-1.5 rounded-md bg-[var(--popover)] px-2 py-1 text-[11px] font-medium text-[var(--primary-text)] shadow-[var(--shadow-floating)]"
              >
                <CornerDownRight className="size-3.5" />
                <span className="min-w-0 truncate">
                  Subtask of {task.title}
                </span>
              </div>
            </>
          )}
        </div>
      </motion.div>
    </Collapsible>
  );
}
