import { useAllDayDroppable } from './useGridDrag';
import { projectFill } from '@/src/lib/project-colors';
import { useStore } from '@/src/store';
import type { Task } from '@myactivity/shared/domain';
import { Plus } from '@/src/components/ui/icons';
import { cn } from '@/src/lib/utils';

/** The all-day row (plans/03 §2.1): a sticky chips row above the columns.
 *  All-day tasks are `date` set with `time` null; dropping a task here
 *  schedules the date and clears the time. The per-day "＋" affordance opens
 *  the inline composer prefilled with that date. */

export function AllDayRow({
  date,
  tasks,
  onOpenTask,
  onAdd,
}: {
  date: string;
  tasks: Task[];
  onOpenTask: (task: Task) => void;
  onAdd: () => void;
}) {
  const { setNodeRef, isOver } = useAllDayDroppable(date);
  const projects = useStore((state) => state.projects);
  return (
    <div
      ref={setNodeRef}
      data-all-day-row
      data-all-day-date={date}
      aria-label={`All-day tasks for ${date}`}
      className={cn(
        'group relative flex min-h-[30px] items-center gap-1.5 overflow-hidden border-b border-border px-1.5 py-1',
        isOver && 'bg-primary/10',
      )}
    >
      {tasks.map((task) => {
        const project = projects.find((item) => item.id === task.projectId);
        return (
          <button
            key={task.id}
            type="button"
            data-all-day-chip={task.id}
            onClick={() => onOpenTask(task)}
            aria-label={`${task.title}${project ? `, ${project.name}` : ''}`}
            className={cn(
              'flex max-w-full min-w-0 items-center gap-1 truncate rounded-md px-1.5 py-0.5 text-[11px] leading-4',
              'bg-secondary hover:bg-accent',
              task.done && 'opacity-40 line-through',
            )}
          >
            {project && (
              <span
                aria-hidden="true"
                className={cn(
                  'size-1.5 shrink-0 rounded-full',
                  projectFill[project.color as keyof typeof projectFill],
                )}
              />
            )}
            <span className="truncate">{task.title}</span>
          </button>
        );
      })}
      <button
        type="button"
        data-all-day-add
        className="ml-auto shrink-0 rounded-full p-1 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
        aria-label={`Add task on ${date}`}
        onClick={onAdd}
      >
        <Plus className="size-3.5" />
      </button>
    </div>
  );
}
