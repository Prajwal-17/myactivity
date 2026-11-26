import { useAllDayDroppable } from './useGridDrag';
import { useStore } from '@/src/store';
import type { Task } from '@myactivity/shared/domain';
import { Checkbox } from '@/src/components/ui/checkbox';
import { cn } from '@/src/lib/utils';
import { useState } from 'react';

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
        'flex min-h-[38px] items-start gap-2 px-1.5 py-1.5',
        !compact && 'border-b border-border',
        isOver && 'bg-primary/10',
      )}
    >
      {!compact && (
        <span className="shrink-0 pt-1 text-[11px] font-medium text-muted-foreground">
          All day
        </span>
      )}
      <div
        className={cn(
          'flex min-w-0 flex-1 gap-1.5',
          compact
            ? 'flex-col'
            : expanded
              ? 'flex-wrap items-center'
              : 'items-center',
        )}
      >
        {shown.map((task) => (
          <AllDayTask
            key={task.id}
            task={task}
            compact={compact}
            onOpenTask={onOpenTask}
          />
        ))}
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
            className="w-fit shrink-0 rounded-md px-2 py-1 text-left text-xs font-medium text-primary-text hover:bg-accent"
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
  compact,
  onOpenTask,
}: {
  task: Task;
  compact: boolean;
  onOpenTask: (task: Task) => void;
}) {
  const project = useStore((state) =>
    state.projects.find((item) => item.id === task.projectId),
  );
  const updateTask = useStore((state) => state.updateTask);
  const [completing, setCompleting] = useState(false);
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
      data-all-day-chip={task.id}
      style={
        project
          ? { backgroundColor: `var(--project-${project.color})` }
          : undefined
      }
      className={cn(
        'flex min-w-0 items-center gap-1.5 rounded-md px-2 py-1 text-[12px] font-medium leading-4',
        compact ? 'w-full' : 'max-w-48 flex-1',
        project
          ? 'text-white dark:text-background'
          : 'bg-secondary text-foreground',
      )}
    >
      <Checkbox
        checked={task.done || completing}
        disabled={completing}
        onCheckedChange={() => void toggle()}
        aria-label={`${task.done ? 'Reopen' : 'Complete'} task: ${task.title}`}
        className={cn(
          'relative size-3.5 min-w-3.5 shrink-0 rounded-full shadow-none',
          project && 'border-current',
        )}
      />
      <button
        type="button"
        onClick={() => onOpenTask(task)}
        aria-label={`${task.title}${project ? `, ${project.name}` : ''}`}
        className={cn(
          'min-w-0 flex-1 truncate text-left focus-visible:outline-2 focus-visible:outline-ring',
          task.done && 'line-through',
        )}
      >
        {task.title}
      </button>
    </div>
  );
}
