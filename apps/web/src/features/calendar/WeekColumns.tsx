import { useRouter } from '@tanstack/react-router';
import {
  SortableContext,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { useDndContext } from '@dnd-kit/core';
import type { HierarchyTarget } from '@myactivity/shared/domain/task-hierarchy';
import { useStore } from '@/src/store';
import { useWeekColumnDroppable } from './useGridDrag';
import { calendarUrl } from './view-state';
import {
  APP_TIME_ZONE,
  dateObject,
  shiftDay,
} from '@myactivity/shared/domain/dates';
import type { Task } from '@myactivity/shared/domain';
import { Button } from '@/src/components/ui/button';
import { Plus } from '@/src/components/ui/icons';
import { TaskRow } from '@/src/components/TaskRow';
import { cn } from '@/src/lib/utils';

const fullDate = new Intl.DateTimeFormat('en-GB', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: APP_TIME_ZONE,
});
const shortDate = new Intl.DateTimeFormat('en-GB', {
  weekday: 'long',
  month: 'short',
  timeZone: APP_TIME_ZONE,
});

type Callbacks = {
  onEdit: (task: Task) => void;
  onComplete: (task: Task) => Promise<void>;
  onAdd: (date: string) => void;
  dropHint: HierarchyTarget | null;
};

export function WeekColumns({
  date,
  today,
  ...callbacks
}: Callbacks & { date: string; today: string }) {
  const tasks = useStore((state) => state.tasks);
  const projects = useStore((state) => state.projects);
  const archived = new Set(
    projects.filter((project) => project.archived).map((project) => project.id),
  );
  const days = Array.from({ length: 7 }, (_, index) => shiftDay(date, index));
  const visible = tasks.filter(
    (task) =>
      !task.parentId &&
      task.date &&
      days.includes(task.date) &&
      !archived.has(task.projectId ?? ''),
  );
  const completed = visible.filter((task) => task.done);
  return (
    <div
      data-week-columns
      data-week-layout="list"
      className="mx-auto flex w-full max-w-[720px] flex-col gap-6 pb-10"
    >
      {!visible.some((task) => !task.done) && (
        <p className="text-sm text-muted-foreground">
          Plan a task for any day below.
        </p>
      )}
      {days.map((day) => (
        <WeekDay
          key={day}
          date={day}
          today={today}
          tasks={visible.filter((task) => task.date === day && !task.done)}
          {...callbacks}
        />
      ))}
      {completed.length > 0 && (
        <details className="border-t border-border pt-4">
          <summary className="cursor-pointer text-sm font-medium text-muted-foreground">
            Completed ({completed.length})
          </summary>
          {days.map((day) => {
            const rows = completed
              .filter((task) => task.date === day)
              .sort(
                (a, b) =>
                  (b.completedAt ?? 0) - (a.completedAt ?? 0) ||
                  a.position - b.position ||
                  a.id.localeCompare(b.id),
              );
            if (!rows.length) return null;
            return (
              <section key={day} className="mt-4">
                <h3 className="text-sm text-muted-foreground">
                  {fullDate.format(dateObject(day))}
                </h3>
                {rows.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    planner
                    hideDate
                    compact
                    onEdit={callbacks.onEdit}
                    onComplete={callbacks.onComplete}
                    draggable={false}
                  />
                ))}
              </section>
            );
          })}
        </details>
      )}
    </div>
  );
}

function WeekDay({
  date,
  today,
  tasks,
  onEdit,
  onComplete,
  onAdd,
  dropHint,
}: Callbacks & { date: string; today: string; tasks: Task[] }) {
  const router = useRouter();
  const { setNodeRef, isOver } = useWeekColumnDroppable(date);
  const { active, over } = useDndContext();
  const targetDate = over?.data.current?.columnDate ?? over?.data.current?.date;
  const highlighted = Boolean(active && (isOver || targetDate === date));
  const accessibleDate = fullDate.format(dateObject(date));
  const nearby =
    date === today ? 'Today' : date === shiftDay(today, 1) ? 'Tomorrow' : null;
  return (
    <section
      ref={setNodeRef}
      data-week-column={date}
      className={cn('rounded-md', highlighted && 'bg-primary/5')}
    >
      <div className="flex min-h-11 items-center justify-between gap-2 border-b border-border">
        <h2>
          <Button
            variant="ghost"
            data-week-column-header={date}
            className="h-11 gap-2 px-1 text-muted-foreground hover:text-foreground"
            aria-label={`${nearby ? nearby + ' · ' : ''}${accessibleDate} · Open Calendar`}
            onClick={() =>
              void router.navigate({ href: calendarUrl('day', date) })
            }
          >
            <span className="grid size-7 place-items-center text-xl font-semibold tabular-nums text-foreground">
              {Number(date.slice(-2))}
            </span>
            <span>{shortDate.format(dateObject(date))}</span>
            {nearby && <span className="text-primary-text">{nearby}</span>}
          </Button>
        </h2>
        <Button
          variant="ghost"
          className="size-11 min-[1100px]:size-9"
          size="icon"
          aria-label={`Add task for ${accessibleDate}`}
          onClick={() => onAdd(date)}
        >
          <Plus size={16} />
        </Button>
      </div>
      <SortableContext
        items={tasks.map((task) => task.id)}
        strategy={verticalListSortingStrategy}
      >
        {tasks.map((task) => (
          <TaskRow
            key={task.id}
            task={task}
            planner
            hideDate
            compact
            columnDate={date}
            onEdit={onEdit}
            onComplete={onComplete}
            draggable
            dropHint={dropHint}
          />
        ))}
      </SortableContext>
      {tasks.length === 0 && (
        <p className="px-2 py-2 text-xs text-muted-foreground">
          No tasks planned
        </p>
      )}
    </section>
  );
}
