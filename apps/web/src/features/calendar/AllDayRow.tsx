import { useState } from 'react';
import { useAllDayDroppable } from './useGridDrag';
import { useStore } from '@/src/store';
import type { Task } from '@myactivity/shared/domain';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/src/components/ui/popover';
import { cn } from '@/src/lib/utils';

/** Date-only tasks remain droppable; overflow opens the complete list. */
export function AllDayRow({
  date,
  compact = false,
  tasks,
  onOpenTask,
}: {
  date: string;
  compact?: boolean;
  tasks: Task[];
  onOpenTask: (task: Task) => void;
}) {
  const { setNodeRef, isOver } = useAllDayDroppable(date);
  const projects = useStore((state) => state.projects);
  const [open, setOpen] = useState(false);
  const limit = compact ? 2 : 3;
  const shown = tasks.slice(0, limit);
  const remaining = tasks.length - shown.length;
  function chip(task: Task, expanded = false) {
    const project = projects.find((item) => item.id === task.projectId);
    return (
      <button
        key={task.id}
        type="button"
        data-all-day-chip={task.id}
        onClick={() => {
          setOpen(false);
          onOpenTask(task);
        }}
        aria-label={`${task.title}${project ? `, ${project.name}` : ''}`}
        style={
          project
            ? { backgroundColor: `var(--project-${project.color})` }
            : undefined
        }
        className={cn(
          'min-w-0 truncate rounded-md px-2 py-1 text-left text-[12px] font-medium leading-4',
          expanded ? 'w-full' : compact ? 'w-full' : 'max-w-48 flex-1',
          project
            ? 'text-white dark:text-background'
            : 'bg-secondary text-foreground hover:bg-accent',
          task.done && 'opacity-60 line-through',
        )}
      >
        {task.title}
      </button>
    );
  }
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
          compact ? 'flex-col' : 'items-center',
        )}
      >
        {shown.map((task) => chip(task))}
        {remaining > 0 && (
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                data-all-day-overflow={date}
                aria-label={`${remaining} more all-day tasks on ${date}`}
                className="w-fit shrink-0 rounded-md px-2 py-1 text-left text-xs font-medium text-primary-text hover:bg-accent"
              >
                {remaining} more
              </button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-64 p-3">
              <p className="mb-2 text-sm font-semibold">
                All-day tasks · {date}
              </p>
              <div className="flex max-h-80 flex-col gap-1.5 overflow-y-auto">
                {tasks.map((task) => chip(task, true))}
              </div>
            </PopoverContent>
          </Popover>
        )}
      </div>
    </div>
  );
}
