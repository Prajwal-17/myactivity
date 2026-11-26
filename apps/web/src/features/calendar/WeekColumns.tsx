import { formatDisplayTime } from '@/src/lib/display-time';
import { useRouter } from '@tanstack/react-router';
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useStore } from '@/src/store';
import { useWorkspaceSession } from '@/src/features/workspace/WorkspaceSession';
import { useWeekColumnDroppable } from './useGridDrag';
import { calendarUrl } from './view-state';
import {
  APP_TIME_ZONE,
  dateObject,
  dayKey as todayKey,
  shiftDay,
  weekStart,
} from '@myactivity/shared/domain/dates';
import type { Task } from '@myactivity/shared/domain';
import { Checkbox } from '@/src/components/ui/checkbox';
import {
  FileText,
  ListChecks,
  Paperclip,
  Plus,
} from '@/src/components/ui/icons';
import { projectFill, projectText } from '@/src/lib/project-colors';
import { cn } from '@/src/lib/utils';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

/** Week view — Any.do-style "Next 7 days" card columns (plans/03 §2.5): seven
 *  day cards, completable task cards, per-column Add Task input, and
 *  cross-column card drag that changes the date in one commit. The old week
 *  day-rail list view is gone. */

export function WeekColumns({
  date,
  mobile,
  onEdit,
}: {
  date: string;
  mobile: boolean;
  onEdit: (task: Task) => void;
}) {
  const tasks = useStore((state) => state.tasks);
  const addTask = useStore((state) => state.addTask);
  const { hiddenProjects, hideCompleted } = useWorkspaceSession();
  const start = weekStart(date);
  const days = Array.from({ length: 7 }, (_, index) => shiftDay(start, index));
  const visible = tasks.filter(
    (task) =>
      !task.parentId &&
      !hiddenProjects.includes(task.projectId ?? '') &&
      (!hideCompleted || !task.done),
  );
  const columnRefs = useRef(new Map<string, HTMLElement>());
  // Mobile shows one day-card at a time; the selected date leads.
  useEffect(() => {
    if (!mobile) return;
    columnRefs.current
      .get(date)
      ?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [mobile, date]);

  return (
    <div
      data-week-columns
      className={cn('flex min-h-0 flex-1 flex-col', mobile ? 'px-3' : 'px-4')}
    >
      <div
        className={cn(
          'flex min-h-0 flex-1 gap-3 overflow-x-auto pb-2',
          mobile && 'snap-x snap-mandatory',
        )}
      >
        {days.map((day) => {
          const columnTasks = visible
            .filter((task) => task.date === day)
            // Completed cards sink to the column bottom (plans/03 §2.5).
            .sort((a, b) =>
              a.done === b.done ? a.position - b.position : a.done ? 1 : -1,
            );
          return (
            <WeekColumn
              key={day}
              date={day}
              tasks={columnTasks}
              onEdit={onEdit}
              onAdd={async (title) => {
                if (!(await addTask({ title, date: day }))) return false;
                toast.success('Task added');
                return true;
              }}
              mobile={mobile}
              registerRef={(node) => {
                if (node) columnRefs.current.set(day, node);
                else columnRefs.current.delete(day);
              }}
            />
          );
        })}
      </div>
    </div>
  );
}

function WeekColumn({
  date,
  tasks,
  onEdit,
  onAdd,
  mobile,
  registerRef,
}: {
  date: string;
  tasks: Task[];
  onEdit: (task: Task) => void;
  onAdd: (title: string) => Promise<boolean>;
  mobile: boolean;
  registerRef?: (node: HTMLElement | null) => void;
}) {
  const { setNodeRef, isOver } = useWeekColumnDroppable(date);
  const isToday = date === todayKey();
  const today = todayKey();
  const label = weekColumnLabel(date, today);
  const [composer, setComposer] = useState('');
  const router = useRouter();
  void completedCount(tasks);

  const body = (
    <>
      <WeekColumnHeader
        date={date}
        label={label}
        isToday={isToday}
        count={tasks.length}
        onOpen={() => void router.navigate({ href: calendarUrl('day', date) })}
      />
      <SortableContext
        items={tasks.map((task) => task.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto p-2">
          {tasks.map((task) => (
            <WeekCard
              key={task.id}
              task={task}
              columnDate={date}
              onEdit={onEdit}
            />
          ))}
          {tasks.length === 0 && (
            <p className="px-1 py-3 text-[12px] leading-5 text-text-tertiary">
              Nothing planned.
            </p>
          )}
        </div>
      </SortableContext>
      <WeekColumnComposer
        value={composer}
        setValue={setComposer}
        onAdd={onAdd}
      />
    </>
  );

  const shell = cn(
    'flex min-h-0 flex-col rounded-xl bg-card [border:1px_solid_var(--border)]',
    mobile ? 'w-full flex-1 snap-center' : 'min-w-[240px] flex-1',
    isToday && !mobile && 'ring-1 ring-primary/30',
    isOver && 'ring-2 ring-primary/40',
  );

  return (
    <div
      ref={(node) => {
        setNodeRef(node);
        registerRef?.(node);
      }}
      data-week-column={date}
      className={shell}
    >
      {body}
    </div>
  );
}

function completedCount(tasks: Task[]) {
  return tasks.filter((task) => task.done).length;
}

function weekColumnLabel(date: string, today: string): string {
  const weekday = dateObject(date).toLocaleDateString('en-US', {
    weekday: 'long',
    timeZone: APP_TIME_ZONE,
  });
  if (date === today) return `Today · ${weekday}`;
  if (date === shiftDay(today, 1)) return `Tomorrow · ${weekday}`;
  return weekday;
}

function WeekColumnHeader({
  date,
  label,
  isToday,
  count,
  onOpen,
}: {
  date: string;
  label: string;
  isToday: boolean;
  count: number;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      data-week-column-header={date}
      onClick={onOpen}
      className="flex items-baseline gap-2 border-b border-border px-3 py-2.5 text-left"
      aria-label={`${label}, ${count} tasks — open day view`}
    >
      <span
        className={cn(
          'truncate text-[12px] font-medium',
          isToday ? 'text-primary-text' : 'text-foreground',
        )}
      >
        {label}
      </span>
      <span className="ml-auto text-[11px] tabular-nums text-muted-foreground">
        {dateObject(date)
          .toLocaleDateString('en-US', {
            timeZone: APP_TIME_ZONE,
            month: 'short',
          })
          .replace('.', '')}{' '}
        {Number(date.slice(-2))} · {count}
      </span>
    </button>
  );
}

function WeekColumnComposer({
  value,
  setValue,
  onAdd,
}: {
  value: string;
  setValue: (value: string) => void;
  onAdd: (title: string) => Promise<boolean>;
}) {
  const [saving, setSaving] = useState(false);
  return (
    <form
      data-week-column-composer
      className="border-t border-border p-2"
      onSubmit={async (event) => {
        event.preventDefault();
        const title = value.trim();
        if (!title || saving) return;
        setSaving(true);
        if (await onAdd(title)) setValue('');
        setSaving(false);
      }}
    >
      <div className="flex items-center gap-1.5 rounded-lg bg-muted px-2.5 py-1.5">
        <Plus
          className="size-3.5 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
        <input
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="Add Task"
          aria-label="Add Task"
          maxLength={300}
          autoComplete="off"
          spellCheck
          data-1p-ignore
          data-lpignore="true"
          className="h-5 min-w-0 flex-1 bg-transparent text-[12px] shadow-none outline-none placeholder:text-muted-foreground"
        />
      </div>
    </form>
  );
}

/** A week task card: project breadcrumb, completable circle, title and a meta
 *  row (time chip, subtask count, notes/attachment indicators). */
function WeekCard({
  task,
  columnDate,
  onEdit,
}: {
  task: Task;
  columnDate: string;
  onEdit: (task: Task) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: task.id,
    data: { kind: 'task', columnDate, title: task.title },
  });
  const project = useStore((state) =>
    state.projects.find((item) => item.id === task.projectId),
  );
  const hasAttachments = useStore(
    (state) => state.hasAttachments[task.id] ?? false,
  );
  const updateTask = useStore((state) => state.updateTask);
  const [completing, setCompleting] = useState(false);

  async function toggleDone() {
    if (completing) return;
    setCompleting(true);
    const done = !task.done;
    await updateTask(task.id, {
      done,
      completedAt: done ? Date.now() : null,
    });
    setCompleting(false);
    if (done) toast.success('Task completed');
  }

  return (
    <div
      ref={setNodeRef}
      data-week-card={task.id}
      {...listeners}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
      }}
      className={cn(
        'group relative flex items-start gap-1 rounded-xl px-2 py-2 text-left hover:bg-accent/60',
        isDragging && 'opacity-30',
      )}
    >
      <button
        type="button"
        className="sr-only focus-visible:not-sr-only focus-visible:rounded-md focus-visible:bg-secondary focus-visible:px-2 focus-visible:py-1 focus-visible:text-xs"
        aria-label={`Drag task: ${task.title}`}
        {...attributes}
      >
        Move task
      </button>
      <Checkbox
        data-no-drag
        checked={task.done || completing}
        disabled={completing}
        onCheckedChange={() => void toggleDone()}
        aria-label={`${task.done ? 'Reopen' : 'Complete'} task: ${task.title}`}
        className="relative mt-0.5 size-[16px] min-w-[16px] rounded-full shadow-none [&::before]:[content:''] [&::before]:absolute [&::before]:inset-[-4px]"
      />
      <button
        type="button"
        className="min-w-0 flex-1 text-left"
        onClick={() => onEdit(task)}
      >
        {project && (
          <span
            className={cn(
              'flex items-center gap-1 text-[11px] font-medium leading-4',
              projectText[project.color as keyof typeof projectText],
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                'size-1.5 rounded-full',
                projectFill[project.color as keyof typeof projectFill],
              )}
            />
            <span className="truncate">{project.name}</span>
          </span>
        )}
        <span
          className={cn(
            'block truncate text-[13px] leading-5',
            task.done && 'line-through',
          )}
        >
          {task.title}
        </span>
        <span className="mt-0.5 flex items-center gap-1.5 text-[11px] leading-4 text-muted-foreground">
          {task.time && (
            <span className="rounded-md bg-primary-soft px-1 text-primary-text tabular-nums">
              {formatDisplayTime(task.time)}
            </span>
          )}
          {task.subtasks.length > 0 && (
            <span className="inline-flex items-center gap-0.5 tabular-nums">
              <ListChecks className="size-3" aria-hidden="true" />
              {task.subtasks.length}
            </span>
          )}
          {task.notes.trim() && (
            <FileText className="size-3" aria-hidden="true" />
          )}
          {hasAttachments && (
            <Paperclip className="size-3" aria-hidden="true" />
          )}
        </span>
      </button>
    </div>
  );
}
