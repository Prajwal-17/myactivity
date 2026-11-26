import { Link } from '@tanstack/react-router';
import { useDraggable } from '@dnd-kit/core';
import {
  DotsSixVertical as GripVertical,
  Inbox,
  X,
} from '@/src/components/ui/icons';
import { useStore } from '@/src/store';
import { useWorkspaceSession } from '@/src/features/workspace/WorkspaceSession';
import {
  dateLabel,
  endOfMonthKey,
  formatTime,
  shiftDay,
  startOfMonthKey,
  weekStart,
} from '@myactivity/shared/domain/dates';
import { projectFill } from '@/src/lib/project-colors';
import type { Task } from '@myactivity/shared/domain';
import { cn } from '@/src/lib/utils';
import type { CalendarView } from './view-state';
import { usePanelDroppable } from './useGridDrag';

/** The unscheduled / time-blocking tray (plans/03 §6): a right-side overlay
 *  with "Without time" (dated tasks in the visible period that have no time)
 *  and "Someday" (the top of the inbox). Rows are draggables in the shared
 *  DndContext; dropping onto the grid schedules date+time, onto a week column
 *  or the all-day row sets the date. Dropping back here is a no-op. */

const SOMEDAY_LIMIT = 8;

export type PanelRange = { from: string; to: string };

export function panelRangeFor(view: CalendarView, date: string): PanelRange {
  if (view === 'day') return { from: date, to: date };
  if (view === 'week') {
    const start = weekStart(date);
    return { from: start, to: shiftDay(start, 6) };
  }
  if (view === 'month')
    return { from: startOfMonthKey(date), to: endOfMonthKey(date) };
  const today = new Date().toISOString().slice(0, 10);
  return { from: today, to: shiftDay(today, 30) };
}

export function TasksPanel({
  open,
  onClose,
  view,
  date,
}: {
  open: boolean;
  onClose: () => void;
  view: CalendarView;
  date: string;
}) {
  const tasks = useStore((state) => state.tasks);
  const { hiddenProjects, hideCompleted } = useWorkspaceSession();
  const { setNodeRef } = usePanelDroppable();
  if (!open) return null;
  const range = panelRangeFor(view, date);
  const visible = tasks.filter(
    (task) =>
      !task.parentId &&
      !hiddenProjects.includes(task.projectId ?? '') &&
      (!hideCompleted || !task.done),
  );
  const withoutTime = visible
    .filter(
      (task) =>
        task.date !== null &&
        !task.time &&
        task.date >= range.from &&
        task.date <= range.to,
    )
    .sort((a, b) => a.date!.localeCompare(b.date!) || a.position - b.position);
  const someday = visible
    .filter((task) => !task.projectId && !task.date)
    .sort((a, b) => a.position - b.position);

  return (
    <aside
      id="tasks-panel"
      ref={setNodeRef}
      data-tasks-panel
      aria-label="Tasks panel"
      className="fixed inset-y-0 right-0 z-30 flex w-[280px] max-w-[85vw] flex-col gap-3 overflow-y-auto bg-popover p-3 shadow-floating [border-left:1px_solid_var(--border)] animate-in fade-in-0 slide-in-from-right-4 duration-panel ease-drawer motion-reduce:animate-none"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-[14px] font-medium">Tasks</h2>
        <button
          type="button"
          className="rounded-full p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
          aria-label="Close tasks panel"
          onClick={onClose}
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
      <section>
        <h3 className="px-2 pb-1 text-[11px] font-medium uppercase tracking-[0.5px] text-muted-foreground">
          Without time
        </h3>
        <div className="flex flex-col">
          {withoutTime.map((task) => (
            <DraggablePanelRow key={task.id} task={task} />
          ))}
          {withoutTime.length === 0 && (
            <p className="px-2 py-3 text-[12px] leading-5 text-text-tertiary">
              Nothing waiting for a time here.
            </p>
          )}
        </div>
      </section>
      <section>
        <h3 className="flex items-center gap-1.5 px-2 pb-1 text-[11px] font-medium uppercase tracking-[0.5px] text-muted-foreground">
          Someday
          <span className="rounded-md bg-muted px-1.5 text-[10px] tabular-nums">
            {someday.length}
          </span>
        </h3>
        <div className="flex flex-col">
          {someday.slice(0, SOMEDAY_LIMIT).map((task) => (
            <DraggablePanelRow key={task.id} task={task} />
          ))}
          {someday.length > SOMEDAY_LIMIT && (
            <Link
              to="/someday"
              className="block px-2 py-1.5 text-[12px] text-primary-text hover:underline"
            >
              Open Someday
            </Link>
          )}
          {someday.length === 0 && (
            <p className="px-2 py-3 text-[12px] leading-5 text-text-tertiary">
              No someday tasks yet.
            </p>
          )}
        </div>
      </section>
      <p className="mt-auto flex items-center gap-2 rounded-lg bg-muted px-3 py-2 text-[11px] leading-4 text-muted-foreground">
        <Inbox className="size-3.5 shrink-0" aria-hidden="true" />
        Drag a task onto the day grid to time it, or onto a column to set its
        date.
      </p>
    </aside>
  );
}

function DraggablePanelRow({ task }: { task: Task }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    // Namespaced so a task never collides with its own week card.
    id: `panel:${task.id}`,
    data: { kind: 'task', source: 'panel', taskId: task.id, title: task.title },
  });
  const projects = useStore((state) => state.projects);
  const project = projects.find((item) => item.id === task.projectId);
  return (
    <div
      ref={setNodeRef}
      data-panel-task={task.id}
      data-panel-title={task.title}
      className={cn(
        'flex touch-none items-center gap-1.5 rounded-lg px-2 py-2 hover:bg-accent',
        isDragging && 'opacity-40',
      )}
      {...attributes}
      {...listeners}
    >
      <GripVertical
        className="size-3.5 shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            'block truncate text-[13px] leading-5',
            task.done && 'line-through opacity-40',
          )}
        >
          {task.title}
        </span>
        {task.date && (
          <span className="block text-[11px] leading-4 text-muted-foreground">
            {dateLabel(task.date)}
            {task.time ? ` · ${formatTime(task.time)}` : ''}
          </span>
        )}
      </span>
      {project && (
        <span
          aria-hidden="true"
          className={cn(
            'size-2 shrink-0 rounded-full',
            projectFill[project.color as keyof typeof projectFill],
          )}
        />
      )}
    </div>
  );
}
