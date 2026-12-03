import { memo, useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import type { Task } from '@myactivity/shared/domain';
import type { HierarchyTarget } from '@myactivity/shared/domain/task-hierarchy';
import { TaskTitle } from './TaskTitle';
import {
  dayKey,
  overdueLabel,
  taskDateLabel,
} from '@myactivity/shared/domain/dates';
import { useStore } from '@/src/store';
import {
  Check,
  ChevronDown,
  File,
  FlagBanner,
  ListChecks,
  Paperclip,
  Star,
} from './ui/icons';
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
import { TaskRowMenu } from './TaskRowMenu';
import type { RowMenuActions } from './ui/row-context-menu';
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
  hideTodayIndicator,
  showCompletionDate,
  hideCompletedSubtasks,
  selectedSubtaskId,
  selecting,
  selected,
  onSelectTask,
  selectionActions,
}: {
  task: Task;
  onEdit: (task: Task) => void;
  onComplete: (task: Task) => Promise<void>;
  draggable: boolean;
  dropHint?: HierarchyTarget | null;
  subtasksExpanded: boolean;
  hideProject?: boolean;
  hideDate?: boolean;
  hideTodayIndicator?: boolean;
  showCompletionDate?: boolean;
  hideCompletedSubtasks: boolean;
  selectedSubtaskId?: string;
  selecting?: boolean;
  selected?: boolean;
  onSelectTask?: (id: string, extend?: boolean) => void;
  selectionActions?: RowMenuActions;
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
  const canDrag = draggable && !selecting;
  const hasNotes = Boolean(task.notes.trim());
  const hasChecklist = task.subtasks.length > 0;
  const today = dayKey();
  const overdue = task.date && !task.done && task.date < today;
  const showToday =
    task.projectId &&
    task.date === today &&
    !showCompletionDate &&
    !hideTodayIndicator;
  const scheduleLabel =
    task.date && !showToday && !showCompletionDate && (!hideDate || overdue)
      ? overdue
        ? overdueLabel(task.date, today)
        : taskDateLabel(task.date, today)
      : '';
  const titleContent = (
    <>
      <span className="pointer-events-none flex min-w-0 items-start gap-1.5">
        {showToday && (
          <Star
            aria-hidden="true"
            data-task-indicator="today"
            className="mt-[5px] size-3.5 shrink-0 fill-current text-(--task-list-today-icon)"
          />
        )}
        <span className="task-name min-w-0 text-[16px] leading-6 text-foreground [overflow-wrap:anywhere]">
          <TaskTitle title={task.title} />
        </span>
      </span>
      {(hasNotes || hasAttachments || hasChecklist) && (
        <span
          aria-hidden="true"
          className="task-row-indicators pointer-events-none inline-flex h-6 shrink-0 items-center gap-1 text-muted-foreground/80 [&_svg]:size-3"
        >
          {hasNotes && <File data-task-indicator="description" />}
          {hasChecklist && <ListChecks data-task-indicator="subtasks" />}
          {hasAttachments && <Paperclip data-task-indicator="attachments" />}
        </span>
      )}
      {scheduleLabel && (
        <span
          className={`pointer-events-none inline-flex h-6 shrink-0 items-center gap-1 text-xs tabular-nums ${overdue ? 'text-destructive-foreground' : 'text-muted-foreground'}`}
        >
          {overdue && (
            <FlagBanner className="size-3.5 fill-current" aria-hidden="true" />
          )}
          {scheduleLabel}
        </span>
      )}
    </>
  );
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
      disabled: {
        draggable: !canDrag || completing,
        droppable: !canDrag || completing,
      },
      data: {
        kind: 'task',
        title: task.title,
      },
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
        data-drag-source={isDragging || undefined}
        className={`sortable-task relative rounded-md ${canDrag ? 'task-draggable' : ''}`}
      >
        {line && <DropIndicator edge={line} />}
        <TaskRowMenu
          task={task}
          disabled={isDragging || completing}
          onComplete={handleComplete}
          onEdit={() => onEdit(task)}
          onSelectTask={onSelectTask && (() => onSelectTask(task.id))}
          selecting={selecting}
          selected={selected}
          selectionActions={selectionActions}
        >
          <div
            data-bulk-selected={selected || undefined}
            data-selecting={selecting || undefined}
            data-drop-nest={taskHint === 'inside' || undefined}
            className="task-row task-row-layout relative rounded-md data-[state=open]:bg-(--ui-selected)"
          >
            <Checkbox
              data-no-drag
              className={`task-check task-row-box relative z-10 shadow-none before:absolute before:-inset-2 before:content-[''] enabled:data-[state=unchecked]:hover:border-(--ui-muted) [&_svg]:size-2.5 ${showCompletionDate ? 'data-[state=checked]:border-logbook-completion data-[state=checked]:bg-logbook-completion data-[state=checked]:text-background data-[state=checked]:hover:enabled:bg-logbook-completion/90 data-[state=checked]:active:enabled:bg-logbook-completion/80' : ''}`}
              checked={task.done}
              aria-label={`${task.done ? 'Reopen' : 'Complete'} task: ${task.title}`}
              onCheckedChange={() => void handleComplete()}
              disabled={completing || selecting}
              aria-busy={completing}
            />
            <div className="task-body min-w-0">
              <div className="task-row-content">
                <div
                  className={`task-heading grid items-start ${hasSubtasks && !selecting ? 'grid-cols-[minmax(0,1fr)_var(--task-row-action-width)] gap-x-2' : 'grid-cols-1'}`}
                >
                  <div className="flex min-h-6 min-w-0 flex-wrap items-start gap-x-2 gap-y-0.5 [&_time]:inline-flex [&_time]:min-h-6 [&_time]:items-center">
                    {showCompletionDate && task.completedAt !== null && (
                      <TaskCompletionDate completedAt={task.completedAt} />
                    )}
                    <Button
                      ref={setActivatorNodeRef}
                      {...(canDrag ? attributes : {})}
                      {...(canDrag ? listeners : {})}
                      data-task-main
                      aria-keyshortcuts={
                        canDrag
                          ? 'Enter Space Shift+F10 Delete Shift+Delete'
                          : 'Enter Shift+F10 Delete Shift+Delete'
                      }
                      aria-label={`Task: ${task.title}`}
                      aria-description={
                        [
                          showToday && 'Scheduled for today',
                          overdue && scheduleLabel,
                          hasNotes && 'Has a description',
                          hasChecklist && 'Has subtasks',
                          hasAttachments && 'Has attachments',
                          !selecting && 'Press Enter to edit',
                        ]
                          .filter(Boolean)
                          .join('. ') || undefined
                      }
                      variant="plain"
                      className="task-main absolute inset-0 z-0 h-full w-full rounded-md p-0 focus-visible:ring-0 [touch-action:pan-y]"
                      onClick={(event) => {
                        if (isDragging) return;
                        event.currentTarget.focus({ preventScroll: true });
                        if (
                          onSelectTask &&
                          (selecting ||
                            event.shiftKey ||
                            event.metaKey ||
                            event.ctrlKey)
                        )
                          onSelectTask(task.id, event.shiftKey);
                        else if (event.detail === 0) onEdit(task);
                      }}
                      onDoubleClick={(event) => {
                        if (
                          !isDragging &&
                          !selecting &&
                          !event.shiftKey &&
                          !event.metaKey &&
                          !event.ctrlKey &&
                          !event.altKey
                        )
                          onEdit(task);
                      }}
                    />
                    {titleContent}
                  </div>
                  {hasSubtasks && !selecting && (
                    <CollapsibleTrigger asChild>
                      <Button
                        data-no-drag
                        type="button"
                        variant="plain"
                        size="icon-xs"
                        className="parent-collapse relative z-10 h-6 min-h-0 w-full p-0 max-mobile:after:absolute max-mobile:after:inset-x-0 max-mobile:after:-inset-y-1 [&>svg:last-child]:size-4"
                        aria-label={`${expanded ? 'Collapse' : 'Expand'} task: ${task.title}`}
                      >
                        <ChevronDown aria-hidden="true" className="size-4" />
                      </Button>
                    </CollapsibleTrigger>
                  )}
                </div>
                {!hideProject && project && (
                  <span className="project-tag block max-w-full truncate text-[12px] leading-3.5 text-muted-foreground">
                    {project.name}
                  </span>
                )}
              </div>
            </div>
            {selecting && (
              <label
                data-no-drag
                className="task-selection-check relative z-10 grid h-6 w-full place-items-center self-center max-mobile:h-8"
              >
                <input
                  type="checkbox"
                  checked={Boolean(selected)}
                  aria-label={`Select task: ${task.title}`}
                  className="peer absolute inset-0 size-full cursor-pointer opacity-0"
                  onChange={(event) =>
                    onSelectTask?.(
                      task.id,
                      event.nativeEvent instanceof MouseEvent &&
                        event.nativeEvent.shiftKey,
                    )
                  }
                />
                <span
                  aria-hidden="true"
                  className="grid size-4.5 place-items-center rounded-full border border-current peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-(--ui-focus) max-mobile:size-5"
                >
                  {selected && <Check className="size-3" strokeWidth={2.5} />}
                </span>
              </label>
            )}
            {taskHint === 'inside' && <DropIndicator edge="after" nested />}
          </div>
        </TaskRowMenu>
        {hasSubtasks && !selecting && (
          <CollapsibleContent
            data-no-drag
            className="inline-subtasks me-2 ms-(--task-title-inset) pb-1.5"
          >
            <section aria-label={`Subtasks for ${task.title}`}>
              <SubtaskList
                items={task.subtasks}
                onOpenParent={() => onEdit(task)}
                selectedId={selectedSubtaskId}
                parentId={task.id}
                dropHint={childHint && !parentLine ? childHint : null}
                hideCompleted={hideCompletedSubtasks}
                onRemove={(id) => removeSubtaskWithUndo(task.id, id)}
                onChange={(subtasks) => void updateTask(task.id, { subtasks })}
              />
            </section>
          </CollapsibleContent>
        )}
      </div>
    </Collapsible>
  );
});
