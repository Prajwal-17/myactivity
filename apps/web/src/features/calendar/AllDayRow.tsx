import { useAllDayDroppable } from './useGridDrag';
import { useStore } from '@/src/store';
import type { Task } from '@myactivity/shared/domain';
import { Checkbox } from '@/src/components/ui/checkbox';
import { cn } from '@/src/lib/utils';
import { useDraggable } from '@dnd-kit/core';
import { useRef, useState, type PointerEvent } from 'react';

/** Date-only tasks stay in the calendar and expand in place. */
export function AllDayRow({
  date,
  compact = false,
  tasks,
  onOpenTask,
  expanded,
  onExpandedChange,
}: {
  date: string;
  compact?: boolean;
  tasks: Task[];
  onOpenTask: (task: Task) => void;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
}) {
  const { setNodeRef, isOver } = useAllDayDroppable(date);
  const limit = compact ? 2 : 3;
  const shown = expanded ? tasks : tasks.slice(0, limit);
  const remaining = Math.max(0, tasks.length - limit);
  return (
    <div
      ref={setNodeRef}
      data-all-day-row
      data-all-day-date={date}
      aria-label={`All-day tasks for ${date}`}
      className={cn(
        'flex min-h-[38px] items-start py-2',
        !compact && 'border-b border-border',
        isOver && 'bg-primary/10',
      )}
    >
      {!compact && (
        <span className="w-14 shrink-0 px-1 pt-1.5 text-right text-[11px] font-medium text-muted-foreground">
          All day
        </span>
      )}
      <div
        className={cn(
          'flex min-w-0 flex-1 flex-col gap-1 px-1.5',
          !compact && 'max-w-[440px]',
        )}
      >
        <div
          className={cn(
            'flex min-w-0 flex-col gap-1',
            expanded && 'max-h-44 overflow-y-auto overscroll-contain pr-1',
          )}
          tabIndex={expanded ? 0 : undefined}
          role={expanded ? 'region' : undefined}
          aria-label={expanded ? `All-day task list for ${date}` : undefined}
        >
          {shown.map((task) => (
            <AllDayTask key={task.id} task={task} onOpenTask={onOpenTask} />
          ))}
        </div>
        {remaining > 0 && (
          <button
            type="button"
            data-all-day-overflow={date}
            aria-expanded={expanded}
            aria-label={
              expanded
                ? `Show fewer all-day tasks on ${date}`
                : `${remaining} more all-day tasks on ${date}`
            }
            onClick={() => onExpandedChange(!expanded)}
            className="w-fit shrink-0 rounded-md px-2 py-1 text-left text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            {expanded ? 'Show less' : `${remaining} more`}
          </button>
        )}
      </div>
    </div>
  );
}

function AllDayTask({
  task,
  onOpenTask,
}: {
  task: Task;
  onOpenTask: (task: Task) => void;
}) {
  const project = useStore((state) =>
    state.projects.find((item) => item.id === task.projectId),
  );
  const updateTask = useStore((state) => state.updateTask);
  const [completing, setCompleting] = useState(false);
  const pointerDown = useRef<{ x: number; y: number } | null>(null);
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } =
    useDraggable({
      id: task.id,
      disabled: completing,
      data: { kind: 'all-day-task', taskId: task.id, title: task.title },
    });
  function handlePointerDown(event: PointerEvent<HTMLButtonElement>) {
    pointerDown.current = { x: event.clientX, y: event.clientY };
    listeners?.onPointerDown?.(event);
  }
  async function toggle() {
    if (completing) return;
    setCompleting(true);
    const done = !task.done;
    try {
      await updateTask(task.id, {
        done,
        completedAt: done ? Date.now() : null,
      });
    } finally {
      setCompleting(false);
    }
  }
  return (
    <div
      ref={setNodeRef}
      data-all-day-chip={task.id}
      style={
        project
          ? {
              backgroundColor: `color-mix(in oklab, var(--project-${project.color}) 18%, var(--background))`,
              borderLeftColor: `var(--project-${project.color})`,
            }
          : undefined
      }
      className={cn(
        'flex min-w-0 w-full items-center gap-1.5 rounded-sm border-l-[3px] border-muted-foreground/60 px-2 py-1 text-[12px] font-medium leading-4 text-foreground',
        !project && 'bg-secondary',
        isDragging && 'opacity-30',
      )}
    >
      <Checkbox
        checked={task.done || completing}
        disabled={completing}
        onCheckedChange={() => void toggle()}
        aria-label={`${task.done ? 'Reopen' : 'Complete'} task: ${task.title}`}
        className={cn(
          'relative size-3.5 min-w-3.5 shrink-0 rounded-full shadow-none',
        )}
      />
      <button
        ref={setActivatorNodeRef}
        type="button"
        {...attributes}
        {...listeners}
        onPointerDown={handlePointerDown}
        onClick={(event) => {
          const down = pointerDown.current;
          pointerDown.current = null;
          if (
            down &&
            (Math.abs(event.clientX - down.x) > 6 ||
              Math.abs(event.clientY - down.y) > 6)
          )
            return;
          onOpenTask(task);
        }}
        aria-label={`${task.title}${project ? `, ${project.name}` : ''}`}
        className={cn(
          'min-w-0 flex-1 cursor-grab touch-none truncate text-left active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-ring',
          task.done && 'line-through',
        )}
      >
        {task.title}
      </button>
    </div>
  );
}
