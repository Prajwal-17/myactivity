import { formatDisplayTime } from '@/src/lib/display-time';
import { useRouter } from '@tanstack/react-router';
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { useDndContext } from '@dnd-kit/core';
import type { HierarchyTarget } from '@myactivity/shared/domain/task-hierarchy';
import { DropIndicator } from '@/src/components/DropIndicator';
import { useStore } from '@/src/store';
import { useWorkspaceSession } from '@/src/features/workspace/WorkspaceSession';
import { useWeekColumnDroppable } from './useGridDrag';
import { calendarUrl, type WeekLayout } from './view-state';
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
  Hash,
  Inbox,
  ListChecks,
  Paperclip,
  Plus,
} from '@/src/components/ui/icons';
import { projectText } from '@/src/lib/project-colors';
import { cn } from '@/src/lib/utils';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

export function WeekColumns({
  date,
  mobile,
  layout,
  onEdit,
  dropHint,
  draggingId,
}: {
  date: string;
  mobile: boolean;
  layout: WeekLayout;
  onEdit: (task: Task) => void;
  dropHint: HierarchyTarget | null;
  draggingId: string | null;
}) {
  const tasks = useStore((state) => state.tasks);
  const addTask = useStore((state) => state.addTask);
  const { hideCompleted } = useWorkspaceSession();
  const start = weekStart(date);
  const days = Array.from({ length: 7 }, (_, index) => shiftDay(start, index));
  const visible = tasks.filter(
    (task) => !task.parentId && (!hideCompleted || !task.done),
  );
  const columnRefs = useRef(new Map<string, HTMLElement>());
  // Mobile shows one day-card at a time; the selected date leads.
  useEffect(() => {
    if (!mobile || layout !== 'board') return;
    columnRefs.current
      .get(date)
      ?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [mobile, date, layout]);

  return (
    <div
      data-week-columns
      data-week-layout={layout}
      className="flex min-h-0 flex-1 flex-col"
    >
      <div
        data-week-task-scroll
        className={cn(
          'flex min-h-0 flex-1',
          layout === 'list'
            ? 'mx-auto w-full max-w-[840px] flex-col gap-7 overflow-y-auto px-1 pb-8'
            : 'items-stretch gap-5 overflow-auto px-1 pb-8',
          mobile && layout === 'board' && 'snap-x snap-proximity',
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
              layout={layout}
              dropHint={
                tasks.find((task) => task.id === draggingId)?.date === day
                  ? dropHint
                  : null
              }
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
  layout,
  registerRef,
  dropHint,
}: {
  date: string;
  tasks: Task[];
  onEdit: (task: Task) => void;
  onAdd: (title: string) => Promise<boolean>;
  mobile: boolean;
  layout: WeekLayout;
  registerRef?: (node: HTMLElement | null) => void;
  dropHint: HierarchyTarget | null;
}) {
  const { setNodeRef, isOver } = useWeekColumnDroppable(date);
  const { active, over } = useDndContext();
  const targetDate = over?.data.current?.columnDate ?? over?.data.current?.date;
  const isDropTarget = Boolean(active && (isOver || targetDate === date));
  const isToday = date === todayKey();
  const today = todayKey();
  const label = weekColumnLabel(date, today);
  const [composer, setComposer] = useState('');
  const router = useRouter();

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
        <div className={cn('flex flex-col', layout === 'board' ? 'gap-2' : '')}>
          {tasks.map((task) => (
            <WeekCard
              key={task.id}
              task={task}
              columnDate={date}
              layout={layout}
              onEdit={onEdit}
              dropHint={dropHint}
            />
          ))}
          {tasks.length === 0 && (
            <p className="px-1 py-3 text-[12px] leading-5 text-text-tertiary">
              No tasks planned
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
    'flex min-h-[180px] flex-col rounded-md transition-colors',
    layout === 'list'
      ? 'w-full shrink-0'
      : mobile
        ? 'w-[min(82vw,320px)] shrink-0 snap-start'
        : 'w-[280px] shrink-0',
    isDropTarget && 'bg-primary/5',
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
      className="group sticky top-0 z-10 flex min-h-12 shrink-0 items-baseline gap-2 bg-background px-1 pb-3 pt-3 text-left"
      aria-label={`${label}, ${count} tasks — open day view`}
    >
      <span
        className={cn(
          'truncate text-[13px] font-semibold group-hover:text-primary-text',
          isToday ? 'text-primary-text' : 'text-foreground',
        )}
      >
        {label}
      </span>
      <span className="text-[12px] tabular-nums text-muted-foreground">
        {dateObject(date)
          .toLocaleDateString('en-US', {
            timeZone: APP_TIME_ZONE,
            month: 'short',
          })
          .replace('.', '')}{' '}
        {Number(date.slice(-2))}
      </span>
      <span className="text-[12px] tabular-nums text-text-tertiary">
        {count}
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
      className="mt-2"
      onSubmit={async (event) => {
        event.preventDefault();
        const title = value.trim();
        if (!title || saving) return;
        setSaving(true);
        if (await onAdd(title)) setValue('');
        setSaving(false);
      }}
    >
      <div className="flex min-h-9 items-center gap-2 rounded-md px-2 text-muted-foreground transition-colors focus-within:bg-accent hover:bg-accent/50">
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
          className="h-8 min-w-0 flex-1 bg-transparent text-[13px] shadow-none outline-none placeholder:text-muted-foreground"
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
  layout,
  onEdit,
  dropHint,
}: {
  task: Task;
  columnDate: string;
  layout: WeekLayout;
  onEdit: (task: Task) => void;
  dropHint: HierarchyTarget | null;
}) {
  const { attributes, listeners, setNodeRef, transition, isDragging } =
    useSortable({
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
  const edge =
    dropHint?.kind === 'task' &&
    dropHint.taskId === task.id &&
    (dropHint.placement === 'before' || dropHint.placement === 'after')
      ? dropHint.placement
      : null;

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
      style={{ transition }}
      className={cn(
        'group relative flex items-start gap-2.5 text-left transition-colors',
        layout === 'board'
          ? 'rounded-lg border border-border bg-muted/40 px-3 py-3 hover:border-border/90 hover:bg-accent/50'
          : 'border-b border-border/60 px-1 py-3 hover:bg-task-hover',
        isDragging && 'opacity-25',
      )}
    >
      {edge && <DropIndicator edge={edge} />}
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
        <span
          className={cn(
            'block break-words text-[13px] leading-5',
            task.done && 'text-muted-foreground line-through',
          )}
        >
          {task.title}
          {task.notes.trim() && (
            <FileText
              className="ml-1.5 inline-block size-3 align-[-1px] text-muted-foreground"
              aria-label="Has description"
            />
          )}
        </span>
        <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] leading-4 text-muted-foreground">
          {task.time && (
            <span className="tabular-nums text-muted-foreground">
              {formatDisplayTime(task.time)}
            </span>
          )}
          {task.subtasks.length > 0 && (
            <span className="inline-flex items-center gap-0.5 tabular-nums">
              <ListChecks className="size-3" aria-hidden="true" />
              {task.subtasks.length}
            </span>
          )}
          {hasAttachments && (
            <Paperclip className="size-3" aria-hidden="true" />
          )}
          <span
            className={cn(
              'inline-flex min-w-0 items-center gap-1',
              project && projectText[project.color as keyof typeof projectText],
            )}
          >
            {project ? (
              <Hash className="size-3 shrink-0" aria-hidden="true" />
            ) : (
              <Inbox className="size-3 shrink-0" aria-hidden="true" />
            )}
            <span className="truncate">{project?.name ?? 'Inbox'}</span>
          </span>
        </span>
      </button>
    </div>
  );
}
