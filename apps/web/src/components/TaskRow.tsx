import { memo, useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import type { Task } from '@myactivity/shared/domain';
import type { HierarchyTarget } from '@myactivity/shared/domain/task-hierarchy';
import { taskTitleParts } from '@myactivity/shared/domain/task-links';
import { dayKey, taskDateLabel } from '@myactivity/shared/domain/dates';
import { useStore } from '@/src/store';
import { TaskTitle } from '@/src/features/tasks/TaskTitle';
import { ChevronDown, File, FlagBanner, Paperclip } from './ui/icons';
import { Button } from './ui/button';
import { Checkbox } from './ui/checkbox';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from './ui/collapsible';
import { DropIndicator } from './DropIndicator';
import { SubtaskList } from './SubtaskList';
import { TaskCompletionDate } from './TaskCompletionDate';
import { TaskSchedule } from './TaskSchedule';
import { TaskRowMenu } from './TaskRowMenu';
import { removeSubtaskWithUndo } from './task-removal';

export const TaskRow = memo(function TaskRow({
  task,
  onEdit,
  onComplete,
  draggable,
  dropHint,
  subtasksExpanded,
  hideProject,
  hideDate,
  showCompletionDate,
  hideCompletedSubtasks,
  selectedSubtaskId,
}: {
  task: Task;
  onEdit: (task: Task) => void;
  onComplete: (task: Task) => Promise<void>;
  draggable: boolean;
  dropHint?: HierarchyTarget | null;
  subtasksExpanded: boolean;
  hideProject?: boolean;
  hideDate?: boolean;
  showCompletionDate?: boolean;
  hideCompletedSubtasks: boolean;
  selectedSubtaskId?: string;
}) {
  const project = useStore((state) =>
    state.projects.find((item) => item.id === task.projectId),
  );
  const updateTask = useStore((state) => state.updateTask);
  const hasAttachments = useStore(
    (state) => state.hasAttachments[task.id] ?? false,
  );
  const [completing, setCompleting] = useState(false);
  const [expanded, setExpanded] = useState(subtasksExpanded);
  const hasSubtasks = task.subtasks.some(
    (item) => !hideCompletedSubtasks || !item.done,
  );
  const hasNotes = Boolean(task.notes.trim());
  const overdue = task.date && !task.done && task.date < dayKey();
  const scheduleLabel =
    task.date && !showCompletionDate && (!hideDate || overdue)
      ? taskDateLabel(task.date)
      : '';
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
      disabled: !draggable || completing,
      data: { kind: 'task', title: task.title },
    });

  async function handleComplete() {
    if (completing) return;
    setCompleting(true);
    try {
      await onComplete(task);
    } finally {
      setCompleting(false);
    }
  }

  return (
    <Collapsible open={expanded} onOpenChange={setExpanded} asChild>
      <div
        ref={setNodeRef}
        data-task-id={task.id}
        className={`sortable-task relative [--subtask-drop-left:-26px] [--subtask-drop-right:-10px] ${draggable ? 'task-draggable' : ''} ${isDragging ? 'opacity-30' : ''}`}
      >
        {line && <DropIndicator edge={line} />}
        <TaskRowMenu
          task={task}
          disabled={isDragging || completing}
          onEdit={() => onEdit(task)}
          onComplete={handleComplete}
        >
          <div
            className={`task-row task-row-layout relative rounded-md transition-colors duration-feedback hover:bg-task-hover focus-within:bg-task-hover data-[state=open]:bg-(--ui-selected) ${taskHint === 'inside' ? 'bg-primary-soft/60' : ''}`}
          >
            <Checkbox
              data-no-drag
              className={`task-check task-row-box relative shadow-none before:absolute before:-inset-2 before:content-[''] enabled:data-[state=unchecked]:hover:border-(--ui-muted) [&_svg]:size-2.5 ${showCompletionDate ? 'data-[state=checked]:border-project-blue data-[state=checked]:bg-project-blue data-[state=checked]:text-background data-[state=checked]:hover:enabled:bg-project-blue/90 data-[state=checked]:active:enabled:bg-project-blue/80' : ''}`}
              checked={task.done}
              aria-label={`${task.done ? 'Reopen' : 'Complete'} task: ${task.title}`}
              onCheckedChange={() => void handleComplete()}
              disabled={completing}
              aria-busy={completing}
            />
            <div className="task-body min-w-0">
              <div
                className={`task-heading grid items-start ${hasSubtasks ? 'grid-cols-[minmax(0,1fr)_var(--task-row-action-width)] gap-x-2' : 'grid-cols-1'}`}
              >
                <div className="flex min-h-6 min-w-0 flex-wrap items-start gap-x-2 gap-y-0.5 [&_time]:inline-flex [&_time]:min-h-6 [&_time]:items-center">
                  {showCompletionDate && task.completedAt !== null && (
                    <TaskCompletionDate completedAt={task.completedAt} />
                  )}
                  <Button
                    ref={setActivatorNodeRef}
                    {...(draggable ? attributes : {})}
                    {...(draggable ? listeners : {})}
                    data-task-main
                    aria-keyshortcuts="Shift+F10"
                    aria-label={`Task: ${task.title}`}
                    aria-description={
                      [
                        hasNotes && 'Has notes',
                        hasAttachments && 'Has attachments',
                      ]
                        .filter(Boolean)
                        .join('. ') || undefined
                    }
                    aria-expanded={false}
                    variant="ghost"
                    className="task-main min-h-6 h-auto min-w-0 max-w-full shrink items-start justify-start gap-2 whitespace-normal rounded-sm border-0 bg-transparent p-0 text-left text-[16px] font-normal leading-6 last:flex-1 hover:bg-transparent dark:hover:bg-transparent [touch-action:pan-y]"
                    onClick={() => !isDragging && onEdit(task)}
                  >
                    <span className="task-name min-w-0 text-foreground [overflow-wrap:anywhere]">
                      {taskTitleParts(task.title)
                        .filter((part) => !part.url)
                        .map((part) => part.text)
                        .join('')
                        .trim() || 'Linked task'}
                    </span>
                    {hasNotes && (
                      <File
                        aria-hidden="true"
                        className="mt-[5px] size-3.5 text-muted-foreground/60"
                      />
                    )}
                    {hasAttachments && (
                      <Paperclip
                        aria-hidden="true"
                        className="mt-[5px] size-3.5 text-muted-foreground/60"
                      />
                    )}
                  </Button>
                  {scheduleLabel && (
                    <TaskSchedule task={task}>
                      <Button
                        type="button"
                        data-no-drag
                        variant="ghost"
                        aria-label={`Change scheduled date for ${task.title}`}
                        aria-description={
                          overdue ? `${scheduleLabel}. Overdue.` : scheduleLabel
                        }
                        className={`h-6 shrink-0 gap-1 border-0 px-1.5 text-xs font-normal tabular-nums ${overdue ? 'text-destructive-foreground hover:text-destructive-foreground' : 'text-muted-foreground'}`}
                      >
                        {overdue && (
                          <FlagBanner
                            className="size-3.5 fill-current"
                            aria-hidden="true"
                          />
                        )}
                        {scheduleLabel}
                      </Button>
                    </TaskSchedule>
                  )}
                </div>
                {hasSubtasks && (
                  <CollapsibleTrigger asChild>
                    <Button
                      data-no-drag
                      type="button"
                      variant="plain"
                      size="icon-xs"
                      className="parent-collapse relative h-6 min-h-0 w-full p-0 max-[760px]:after:absolute max-[760px]:after:inset-x-0 max-[760px]:after:-inset-y-1 [&>svg:last-child]:size-4"
                      aria-label={`${expanded ? 'Collapse' : 'Expand'} task: ${task.title}`}
                    >
                      <ChevronDown aria-hidden="true" className="size-4" />
                    </Button>
                  </CollapsibleTrigger>
                )}
              </div>
              <TaskTitle title={task.title} />
              {!hideProject && project && (
                <span className="project-tag block max-w-full truncate text-[12px] leading-3.5 text-muted-foreground">
                  {project.name}
                </span>
              )}
              {hasSubtasks && (
                <CollapsibleContent
                  data-no-drag
                  className="inline-subtasks mt-1"
                >
                  <section aria-label={`Subtasks for ${task.title}`}>
                    <SubtaskList
                      items={task.subtasks}
                      selectedId={selectedSubtaskId}
                      parentId={draggable ? task.id : undefined}
                      dropHint={childHint && !parentLine ? childHint : null}
                      hideCompleted={hideCompletedSubtasks}
                      onRemove={(id) => removeSubtaskWithUndo(task.id, id)}
                      onChange={(subtasks) =>
                        void updateTask(task.id, { subtasks })
                      }
                    />
                  </section>
                </CollapsibleContent>
              )}
            </div>
            {taskHint === 'inside' && (
              <DropIndicator edge="after" indent="inside" />
            )}
          </div>
        </TaskRowMenu>
      </div>
    </Collapsible>
  );
});
