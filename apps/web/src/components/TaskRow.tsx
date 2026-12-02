import { formatDisplayTime } from '@/src/lib/display-time';
import { taskTitleParts } from '@myactivity/shared/domain/task-links';
import { TaskTitle } from '@/src/features/tasks/TaskTitle';
import { SubtaskComposer } from '@/src/features/tasks/SubtaskComposer';
import { TaskSchedule } from './TaskSchedule';
import { Button } from '@/src/components/ui/button';
import { Checkbox } from '@/src/components/ui/checkbox';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/src/components/ui/collapsible';
import { taskDateLabel } from '@myactivity/shared/domain/dates';
import { projectFill } from '@/src/lib/project-colors';
import type { HierarchyTarget } from '@myactivity/shared/domain/task-hierarchy';
import { useStore } from '@/src/store';
import type { Task } from '@myactivity/shared/domain';
import { useSortable } from '@dnd-kit/sortable';
import { motion } from 'motion/react';
import {
  ChevronDown,
  FileText,
  Paperclip,
  Inbox,
  ListChecks,
} from '@/src/components/ui/icons';
import { memo, useState } from 'react';
import { DropIndicator } from './DropIndicator';
import { SubtaskList } from './SubtaskList';
import { dayPartLabels } from './DayPartPicker';
import { TaskActions } from './TaskActions';
import { TaskCompletionTime } from './TaskCompletionTime';

export const TaskRow = memo(function TaskRow({
  task,
  onEdit,
  onComplete,
  draggable,
  compact = false,
  dropHint = null,
  className = '',
  subtasksExpanded,
  hideProject = false,
  hideDate = false,
  hideCompletedSubtasks = false,
  today = false,
  planner = false,
  columnDate,
}: {
  task: Task;
  onEdit: (task: Task) => void;
  onComplete: (task: Task) => Promise<void>;
  draggable: boolean;
  compact?: boolean;
  dropHint?: HierarchyTarget | null;
  className?: string;
  subtasksExpanded?: boolean;
  hideProject?: boolean;
  hideDate?: boolean;
  hideCompletedSubtasks?: boolean;
  today?: boolean;
  planner?: boolean;
  columnDate?: string;
}) {
  const project = useStore((state) =>
    state.projects.find((p) => p.id === task.projectId),
  );
  const updateTask = useStore((state) => state.updateTask);
  const hasAttachments = useStore(
    (state) => state.hasAttachments[task.id] ?? false,
  );
  const [completing, setCompleting] = useState(false);
  const [expanded, setExpanded] = useState(subtasksExpanded ?? true);
  const [addingSubtask, setAddingSubtask] = useState(false);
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
    items,
    index,
    transition,
    isDragging,
  } = useSortable({
    id: task.id,
    disabled: !draggable || completing,
    data: { kind: 'task', title: task.title, columnDate },
  });
  async function handleComplete() {
    if (completing) return;
    setCompleting(true);
    await onComplete(task);
    setCompleting(false);
  }
  function move(target: string) {
    void useStore.getState().reorderTasks(items.map(String), task.id, target);
  }
  const previous =
    planner && draggable && index > 0 ? String(items[index - 1]) : null;
  const next =
    planner && draggable && index >= 0 && index < items.length - 1
      ? String(items[index + 1])
      : null;
  return (
    <Collapsible open={expanded} onOpenChange={setExpanded} asChild>
      <motion.div
        ref={setNodeRef}
        style={{
          transition,
          opacity: isDragging ? 0.3 : 1,
        }}
        data-task-id={task.id}
        data-week-card={columnDate ? task.id : undefined}
        className={`sortable-task relative ${line ? 'z-20' : ''} ${className} ${subtaskDropInsets} ${draggable ? 'task-draggable [&_.task-main]:[user-select:none] [&_.task-main]:[-webkit-touch-callout:none]' : ''}`}
      >
        {line && <DropIndicator edge={line} />}
        <div
          className={`task-row relative grid cursor-pointer min-h-11 items-start px-1 py-1.5 transition-colors duration-feedback max-[760px]:min-h-[52px] max-[760px]:py-2.5 gap-1.5 rounded-[8px] max-[760px]:gap-1.5 [&_>_.task-check]:mt-[7px] ${today ? 'grid-cols-[18px_18px_minmax(0,_1fr)] max-[760px]:grid-cols-[16px_18px_minmax(0,_1fr)]' : compact ? (visibleSubtasks.length ? 'grid-cols-[18px_18px_minmax(0,_1fr)] max-[760px]:grid-cols-[16px_18px_minmax(0,_1fr)]' : 'grid-cols-[18px_minmax(0,_1fr)] max-[760px]:grid-cols-[18px_minmax(0,_1fr)]') : 'min-[761px]:grid-cols-[56px_18px_18px_minmax(0,_1fr)] grid-cols-[16px_18px_minmax(0,_1fr)] max-[760px]:grid-cols-[16px_18px_minmax(0,_1fr)]'} ${taskHint === 'inside' ? 'bg-primary-soft/40' : ''} ${task.done ? 'task-done [&_.task-name]:[text-decoration:line-through] [&_.task-name]:text-muted-foreground' : ''}`}
        >
          {/* Keep scheduled times in a shared desktop gutter across list views;
              Today puts them in the meta so every row shares one leading edge. */}
          {!compact && !today && (
            <div className="task-time-gutter hidden min-[761px]:flex justify-end pt-2.5 pr-1.5 min-[761px]:w-[56px]">
              {!planner && task.time && (
                <TaskSchedule task={task} planner={planner}>
                  <Button
                    type="button"
                    data-no-drag
                    variant="ghost"
                    aria-label={`Change scheduled date for ${task.title}`}
                    className="h-6 whitespace-nowrap rounded-md px-1.5 text-[11px] leading-6 text-text-tertiary tabular-nums hover:bg-accent hover:text-foreground"
                  >
                    {formatDisplayTime(task.time)}
                  </Button>
                </TaskSchedule>
              )}
            </div>
          )}
          {(today || !compact || visibleSubtasks.length > 0) && (
            <div className="task-toggle-slot grid h-8 w-[18px] [place-items:center] max-[760px]:w-[16px] [&_.parent-collapse]:h-[22px] [&_.parent-collapse]:w-[22px]">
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
            className={`task-check relative mt-[2px] h-[18px] w-[18px] min-w-[18px] shrink-[0] rounded-[4px] shadow-[none] [&::before]:[content:''] [&::before]:absolute [&::before]:inset-[-5px] [&.is-completing]:opacity-[1] [&.is-completing_svg]:[stroke-dasharray:30] [&.is-completing_svg]:[animation:check-draw_0.16s_ease-out_both] ${completing ? 'is-completing' : ''}`}
            checked={task.done || completing}
            aria-label={`${task.done ? 'Reopen' : 'Complete'} task: ${task.title}`}
            onCheckedChange={() => void handleComplete()}
            disabled={completing}
            aria-busy={completing}
          />
          <div className="task-body flex-1 min-w-0">
            <div
              className={`task-heading relative flex min-h-8 items-center gap-1 max-[760px]:flex-wrap max-[760px]:items-start [&_.task-actions]:top-0 ${planner && !addingSubtask ? 'pr-10 min-[1100px]:pr-8' : ''} ${today || planner ? '' : 'min-[761px]:[&:hover_.task-actions-desktop]:pointer-events-auto min-[761px]:[&:hover_.task-actions-desktop]:opacity-100 min-[761px]:[&:hover_.task-meta]:pointer-events-none min-[761px]:[&:hover_.task-meta]:opacity-0 min-[761px]:[&:focus-within_.task-actions-desktop]:pointer-events-auto min-[761px]:[&:focus-within_.task-actions-desktop]:opacity-100 min-[761px]:[&:focus-within_.task-meta]:pointer-events-none min-[761px]:[&:focus-within_.task-meta]:opacity-0'}`}
            >
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-1">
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
                  className={`task-main h-auto min-h-6 min-w-0 flex-[0_1_auto] items-start justify-start gap-1 whitespace-normal rounded-sm bg-transparent p-0 text-left font-normal hover:bg-transparent dark:hover:bg-transparent [touch-action:pan-y] ${draggable ? 'active:cursor-grabbing' : ''} ${isDragging ? 'cursor-grabbing' : ''}`}
                  onClick={(event) => {
                    console.debug(
                      'DBG-EDIT id=' +
                        task.id +
                        ' label=' +
                        event.currentTarget.getAttribute('aria-label') +
                        ' text=' +
                        event.currentTarget.textContent?.slice(0, 40),
                    );
                    if (!isDragging) onEdit(task);
                  }}
                >
                  <span
                    className={`task-title-line min-w-0 max-w-full leading-[22px] tracking-normal [overflow-wrap:anywhere] max-[760px]:whitespace-normal text-[14px]`}
                  >
                    <span className="task-name font-[450] text-foreground [transition:color_0.15s]">
                      {taskTitleParts(task.title)
                        .filter((part) => !part.url)
                        .map((part) => part.text)
                        .join('')
                        .trim() || 'Linked task'}
                    </span>
                    {!planner && task.done && task.completedAt !== null && (
                      <span className="max-[760px]:hidden">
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
                <TaskTitle title={task.title} />
              </div>
              <div
                className={`task-meta ml-auto flex min-h-6 shrink-0 items-center gap-2 pl-2 text-[12px] transition-opacity duration-100 motion-reduce:transition-none max-[760px]:w-full max-[760px]:basis-full max-[760px]:flex-wrap max-[760px]:justify-end max-[760px]:min-h-5 max-[760px]:items-center max-[760px]:gap-x-2 max-[760px]:gap-y-0 max-[760px]:pl-0`}
              >
                {!planner && task.done && task.completedAt !== null && (
                  <span className="min-[761px]:hidden">
                    <TaskCompletionTime completedAt={task.completedAt} />
                  </span>
                )}
                {task.date &&
                  (!hideDate ||
                    (!planner && task.time) ||
                    (columnDate && task.dayPart)) && (
                    <span
                      className={
                        !planner && task.time && hideDate && !today
                          ? 'min-[761px]:hidden'
                          : ''
                      }
                    >
                      <TaskSchedule task={task} planner={planner}>
                        <Button
                          type="button"
                          data-no-drag
                          variant="ghost"
                          aria-label={`Change scheduled date for ${task.title}`}
                          className={
                            today
                              ? 'h-6 whitespace-nowrap rounded-md px-1.5 text-[12px] text-muted-foreground tabular-nums hover:bg-task-hover hover:text-foreground'
                              : 'h-6 whitespace-nowrap rounded-md bg-primary-soft px-1.5 text-[12px] leading-6 text-primary-text tabular-nums max-[760px]:text-[12px] max-[760px]:leading-5 hover:bg-primary-soft dark:hover:bg-primary-soft'
                          }
                        >
                          {planner
                            ? hideDate && task.dayPart
                              ? dayPartLabels[task.dayPart]
                              : `${taskDateLabel(task.date)}${task.dayPart ? ' · ' + dayPartLabels[task.dayPart] : ''}`
                            : hideDate && task.time
                              ? formatDisplayTime(task.time)
                              : taskDateLabel(task.date)}
                        </Button>
                      </TaskSchedule>
                    </span>
                  )}
                {!hideProject &&
                  (project ? (
                    <span className="inline-flex max-w-36 items-center gap-1.5 truncate text-[12px] leading-6 text-muted-foreground max-[760px]:max-w-40 max-[760px]:text-[12px] max-[760px]:leading-5">
                      <span
                        aria-hidden="true"
                        className={`size-2 shrink-0 rounded-full ${projectFill[project.color]}`}
                      />
                      <span className="truncate">{project.name}</span>
                    </span>
                  ) : (
                    <span className="inline-flex max-w-36 items-center gap-1 truncate text-[12px] leading-6 text-muted-foreground max-[760px]:max-w-40 max-[760px]:text-[12px] max-[760px]:leading-5 [&_svg]:size-3">
                      <Inbox size={12} />
                      Inbox
                    </span>
                  ))}
                {planner && visibleSubtasks.length > 0 && (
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
              {(planner || !today) && !addingSubtask && (
                <TaskActions
                  planner={planner}
                  task={task}
                  moveUp={previous ? () => move(previous) : undefined}
                  moveDown={next ? () => move(next) : undefined}
                  onEdit={() => onEdit(task)}
                  onAddSubtask={() => {
                    setExpanded(true);
                    setAddingSubtask(true);
                  }}
                />
              )}
            </div>
            {visibleSubtasks.length > 0 && (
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
            {addingSubtask && (
              <SubtaskComposer
                taskId={task.id}
                taskTitle={task.title}
                onClose={() => setAddingSubtask(false)}
              />
            )}
          </div>
          {taskHint === 'inside' && (
            <DropIndicator edge="after" indent="inside" />
          )}
        </div>
      </motion.div>
    </Collapsible>
  );
});
