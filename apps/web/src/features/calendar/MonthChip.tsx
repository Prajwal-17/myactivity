import { formatDisplayTime } from '@/src/lib/display-time';
import type { Task } from '@myactivity/shared/domain';
import { Checkbox } from '@/src/components/ui/checkbox';
import { cn } from '@/src/lib/utils';
import { useStore } from '@/src/store';
import { useDraggable } from '@dnd-kit/core';
import { toast } from 'sonner';
import {
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';

/** A month cell chip (plans/03 §3): a raised pill holding a circle checkbox
 *  that completes in place plus the 12px title, drag-liftable to any other
 *  scheduling drop target. Timed tasks carry a time prefix. */

export function MonthChip({
  task,
  date,
  selected,
  onSelect,
  onOpen,
  onToggleDone,
}: {
  task: Task;
  date: string;
  selected: boolean;
  onSelect: () => void;
  onOpen: () => void;
  onToggleDone: (task: Task) => Promise<void>;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `month:${task.id}`,
    data: {
      kind: 'task',
      taskId: task.id,
      title: task.title,
      columnDate: date,
    },
  });
  const project = useStore((state) =>
    state.projects.find((item) => item.id === task.projectId),
  );
  const [completing, setCompleting] = useState(false);
  const pointerDown = useRef<{ x: number; y: number } | null>(null);

  async function toggleDone() {
    if (completing) return;
    setCompleting(true);
    await onToggleDone(task);
    setCompleting(false);
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLSpanElement>) {
    pointerDown.current = { x: event.clientX, y: event.clientY };
    // dnd-kit's sensor listener stays wired; this only records the origin.
    listeners?.onPointerDown?.(event);
  }

  return (
    <div
      ref={setNodeRef}
      data-month-chip={task.id}
      data-month-chip-title={task.title}
      data-month-chip-selected={selected || undefined}
      style={
        project
          ? {
              backgroundColor: `color-mix(in oklab, var(--project-${project.color}) 18%, var(--background))`,
              borderLeftColor: `var(--project-${project.color})`,
            }
          : undefined
      }
      className={cn(
        'group/chip flex min-h-[20px] min-w-0 items-center gap-1 rounded-sm border-l-[3px] border-muted-foreground/60 px-1.5 py-px text-left text-foreground hover:brightness-125',
        !project && 'bg-secondary',
        selected && 'ring-1 ring-inset ring-primary/60',
        isDragging && 'opacity-30',
      )}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        className="flex min-w-0 flex-1 cursor-grab touch-none items-center gap-1 text-left active:cursor-grabbing"
        onPointerDown={handlePointerDown}
        onClick={(event) => {
          event.stopPropagation();
          // A pointer that moved is a drag, not a select/open click.
          const down = pointerDown.current;
          pointerDown.current = null;
          if (
            down &&
            (Math.abs(event.clientX - down.x) > 6 ||
              Math.abs(event.clientY - down.y) > 6)
          )
            return;
          if (selected) onOpen();
          else onSelect();
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.metaKey && !event.ctrlKey) {
            event.preventDefault();
            onOpen();
          }
        }}
        aria-label={`Task: ${task.title}`}
      >
        <span
          className={cn(
            'min-w-0 flex-1 truncate text-[13px] leading-5',
            task.done && 'line-through',
          )}
        >
          {task.time && (
            <span className="mr-1 tabular-nums text-inherit opacity-85">
              {formatDisplayTime(task.time)}
            </span>
          )}
          {task.title}
        </span>
      </button>
      <Checkbox
        data-no-drag
        checked={task.done || completing}
        disabled={completing}
        onCheckedChange={() => void toggleDone()}
        aria-label={`${task.done ? 'Reopen' : 'Complete'} task: ${task.title}`}
        className={cn(
          'relative mr-px size-[14px] min-w-[14px] shrink-0 rounded-full shadow-none [&::before]:[content:""] [&::before]:absolute [&::before]:inset-[-4px]',
        )}
      />
    </div>
  );
}

/** Completion helper shared by the chips and the overflow list. */
export async function toggleMonthTask(task: Task) {
  const { updateTask } = useStore.getState();
  const done = !task.done;
  await updateTask(task.id, {
    done,
    completedAt: done ? Date.now() : null,
  });
  if (done) toast.success('Task completed');
}
