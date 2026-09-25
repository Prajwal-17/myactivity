import {
  APP_TIME_ZONE,
  dateLabel,
  dateObject,
  dayKey,
  shiftDay,
  weekStart,
} from '@/src/lib/dates';
import type { Task } from '@/src/types';
import type { HierarchyTarget } from '@/src/lib/task-hierarchy';
import { useDroppable } from '@dnd-kit/core';
import {
  SortableContext,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { ChevronLeft, ChevronRight, Columns3, List, Plus } from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { DatePicker } from './DatePicker';
import { TaskComposer } from './TaskComposer';
import { TaskRow } from './TaskRow';
import { Button } from './ui/button';

function DateColumn({
  date,
  tasks,
  onEdit,
  onComplete,
  draggable,
  dropHint,
}: {
  date: string;
  tasks: Task[];
  onEdit: (task: Task) => void;
  onComplete: (task: Task) => Promise<void>;
  draggable: boolean;
  dropHint?: HierarchyTarget | null;
}) {
  const [adding, setAdding] = useState(false);
  const { setNodeRef, isOver } = useDroppable({
    id: `date:${date}`,
    data: { kind: 'date', date },
  });
  const today = dayKey();
  const tomorrow = shiftDay(today, 1);
  const label =
    date === today
      ? 'Today'
      : date === tomorrow
        ? 'Tomorrow'
        : dateObject(date).toLocaleDateString(undefined, {
            weekday: 'long',
            timeZone: APP_TIME_ZONE,
          });
  const fullDate = dateObject(date).toLocaleDateString(undefined, {
    dateStyle: 'full',
    timeZone: APP_TIME_ZONE,
  });

  return (
    <section
      ref={setNodeRef}
      data-date={date}
      className={`upcoming-column min-h-[280px] w-[280px] shrink-0 rounded-lg pb-3 transition-colors min-[1500px]:w-[300px] max-[760px]:w-[calc(100vw-48px)] motion-reduce:transition-none ${isOver ? 'bg-accent/50' : ''}`}
      aria-label={`${fullDate} tasks`}
    >
      <h2 className="flex items-baseline gap-2 pb-4 text-base font-semibold text-foreground">
        <span>
          {dateObject(date).toLocaleDateString(undefined, {
            day: 'numeric',
            month: 'short',
            timeZone: APP_TIME_ZONE,
          })}{' '}
          · {label}
        </span>
        <span className="text-xs font-normal tabular-nums text-muted-foreground">
          {tasks.length}
        </span>
      </h2>
      <SortableContext
        items={tasks.map((task) => task.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="space-y-2">
          <AnimatePresence initial={false}>
            {tasks.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                onEdit={() => onEdit(task)}
                onComplete={() => onComplete(task)}
                draggable={draggable}
                dropHint={dropHint}
                board
                className="rounded-xl border border-border bg-card px-3 shadow-sm [&_.task-row]:min-h-0 [&_.task-row]:gap-2 [&_.task-row]:border-0 [&_.task-row]:py-2 [&_.task-heading]:flex-wrap [&_.task-heading]:gap-x-2 [&_.task-heading]:min-h-0 [&_.task-main]:min-h-6 [&_.task-main]:flex-none [&_.task-main]:max-w-[calc(100%-36px)] [&_.task-meta]:ml-0 [&_.task-meta]:min-h-5 [&_.task-meta]:w-full [&_.task-meta]:max-w-none [&_.task-meta]:flex-row [&_.task-meta]:items-center [&_.task-meta]:justify-start [&_.task-meta]:gap-3 [&_.task-meta]:pl-0 [&_.task-meta]:leading-5 [&_.project-tag]:leading-5 [&_.task-name]:whitespace-normal [&_.task-name]:text-[15px] [&_.task-date]:hidden"
              />
            ))}
          </AnimatePresence>
        </div>
      </SortableContext>
      {adding ? (
        <div className="mt-3">
          <TaskComposer onClose={() => setAdding(false)} defaultDate={date} />
        </div>
      ) : (
        <Button
          variant="ghost"
          className="mt-3 h-9 w-full justify-start gap-2 px-2 text-sm font-normal text-muted-foreground hover:text-[var(--primary-text)]"
          onClick={() => setAdding(true)}
          aria-label={`Add task for ${fullDate}`}
        >
          <Plus className="size-4 text-[var(--primary-text)]" />
          Add task
        </Button>
      )}
    </section>
  );
}

function SelectedDateList({
  date,
  tasks,
  onEdit,
  onComplete,
  draggable,
  dropHint,
}: {
  date: string;
  tasks: Task[];
  onEdit: (task: Task) => void;
  onComplete: (task: Task) => Promise<void>;
  draggable: boolean;
  dropHint?: HierarchyTarget | null;
}) {
  const [adding, setAdding] = useState(false);
  const dayTasks = tasks.filter((task) => !task.done && task.date === date);
  const { setNodeRef, isOver, active } = useDroppable({
    id: `date:${date}`,
    data: { kind: 'date', date },
  });
  const fullDate = dateObject(date).toLocaleDateString(undefined, {
    dateStyle: 'full',
    timeZone: APP_TIME_ZONE,
  });

  return (
    <section
      ref={setNodeRef}
      className={`upcoming-day-list mt-5 min-h-[180px] min-w-0 rounded-lg transition-colors motion-reduce:transition-none ${isOver ? 'bg-accent/35' : ''}`}
      aria-label={`${fullDate} tasks`}
    >
      <div className="mb-2 flex min-h-9 items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-[14px] font-medium text-muted-foreground">
          Tasks
          <span className="rounded-[5px] bg-[var(--secondary)] px-1.5 py-0.5 text-[10px] tabular-nums">
            {dayTasks.length}
          </span>
        </h2>
        {!adding && (
          <Button
            variant="ghost"
            size="sm"
            className="h-9 gap-1.5 text-muted-foreground hover:text-[var(--primary-text)]"
            onClick={() => setAdding(true)}
          >
            <Plus className="size-4 text-[var(--primary-text)]" />
            Add task
          </Button>
        )}
      </div>
      {adding && (
        <div className="mb-3">
          <TaskComposer onClose={() => setAdding(false)} defaultDate={date} />
        </div>
      )}
      <SortableContext
        items={dayTasks.map((task) => task.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="task-list">
          <AnimatePresence initial={false}>
            {dayTasks.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                onEdit={() => onEdit(task)}
                onComplete={() => onComplete(task)}
                draggable={draggable}
                dropHint={dropHint}
              />
            ))}
          </AnimatePresence>
        </div>
      </SortableContext>
      {!dayTasks.length && !adding && (
        <p className="py-8 text-center text-[13px] text-muted-foreground">
          {active
            ? 'Drop a task here'
            : `No tasks scheduled for ${dateLabel(date)}.`}
        </p>
      )}
    </section>
  );
}

export function Upcoming({
  selected,
  onSelect,
  layout,
  onLayoutChange,
  tasks,
  onEdit,
  onComplete,
  draggable,
  dropHint,
}: {
  selected: string;
  onSelect: (date: string) => void;
  layout: 'list' | 'board';
  onLayoutChange: (layout: 'list' | 'board') => void;
  tasks: Task[];
  onEdit: (task: Task) => void;
  onComplete: (task: Task) => Promise<void>;
  draggable: boolean;
  dropHint?: HierarchyTarget | null;
}) {
  const boardRef = useRef<HTMLDivElement>(null);
  const dayButtons = useRef<Array<HTMLButtonElement | null>>([]);
  const firstDay = weekStart(selected);
  const dates = Array.from({ length: 7 }, (_, index) =>
    shiftDay(firstDay, index),
  );
  const today = dayKey();
  const isCurrentWeek = weekStart(today) === firstDay;
  useEffect(() => {
    if (layout !== 'board') return;
    const board = boardRef.current;
    const column = board?.querySelector<HTMLElement>(
      `[data-date="${CSS.escape(selected)}"]`,
    );
    if (!board || !column) return;
    const boardRect = board.getBoundingClientRect();
    const columnRect = column.getBoundingClientRect();
    const offset =
      board.scrollLeft +
      columnRect.left -
      boardRect.left -
      (board.clientWidth - column.offsetWidth) / 2;
    board.scrollLeft = Math.max(0, offset);
  }, [selected, layout]);
  return (
    <section
      className="upcoming-calendar mt-4 min-w-0"
      aria-label="Upcoming schedule"
    >
      <div className="flex h-8 items-center justify-between gap-2">
        <DatePicker
          value={selected}
          onChange={onSelect}
          label="Jump to date"
          heading
          clearable={false}
        />
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            className="h-8 px-2 text-xs text-muted-foreground"
            onClick={() => onSelect(dayKey())}
          >
            Today
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-8"
            aria-label="Previous week"
            onClick={() => onSelect(shiftDay(selected, -7))}
          >
            <ChevronLeft className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-8"
            aria-label="Next week"
            onClick={() => onSelect(shiftDay(selected, 7))}
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="shrink-0 text-[12px] font-medium text-secondary-foreground">
            {isCurrentWeek ? 'This week' : 'Week of'}
          </span>
          <span className="truncate text-[11px] tabular-nums text-muted-foreground max-[390px]:hidden">
            {dateLabel(dates[0])} – {dateLabel(dates[6])}
          </span>
        </div>
        <fieldset className="flex shrink-0 items-center rounded-lg bg-[var(--muted)] p-0.5">
          <legend className="sr-only">Upcoming layout</legend>
          <Button
            variant="ghost"
            size="sm"
            className={`h-8 gap-1.5 px-2 text-xs max-[390px]:[&_span]:hidden ${layout === 'list' ? 'bg-[var(--secondary)] text-foreground shadow-sm' : 'text-muted-foreground'}`}
            aria-label="List view"
            aria-pressed={layout === 'list'}
            onClick={() => onLayoutChange('list')}
          >
            <List className="size-3.5" />
            <span>List</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className={`h-8 gap-1.5 px-2 text-xs max-[390px]:[&_span]:hidden ${layout === 'board' ? 'bg-[var(--secondary)] text-foreground shadow-sm' : 'text-muted-foreground'}`}
            aria-label="Board view"
            aria-pressed={layout === 'board'}
            onClick={() => onLayoutChange('board')}
          >
            <Columns3 className="size-3.5" />
            <span>Board</span>
          </Button>
        </fieldset>
      </div>
      <fieldset className="m-0 mt-1 grid min-w-0 grid-cols-7 gap-1 border-0 p-0 max-[760px]:gap-0.5 max-[390px]:-mx-4 max-[390px]:gap-0">
        <legend className="sr-only">
          Week of{' '}
          {dateObject(dates[0]).toLocaleDateString(undefined, {
            dateStyle: 'long',
            timeZone: APP_TIME_ZONE,
          })}
        </legend>
        {dates.map((date, index) => {
          const weekday = dateObject(date).toLocaleDateString(undefined, {
            weekday: 'short',
            timeZone: APP_TIME_ZONE,
          });
          const taskCount = tasks.filter(
            (task) => !task.done && task.date === date,
          ).length;
          const currentDate = date === today;
          const activeDate = date === selected;
          return (
            <Button
              key={date}
              ref={(element) => {
                dayButtons.current[index] = element;
              }}
              data-week-date={date}
              variant="ghost"
              className={`relative h-12 min-h-11 w-full min-w-0 flex-col gap-0 rounded-lg px-1 text-muted-foreground ${activeDate ? 'bg-[var(--primary-soft)] text-[var(--primary-text)] hover:bg-[var(--primary-soft)] hover:text-[var(--primary-text)]' : 'hover:bg-accent hover:text-foreground'} ${currentDate && !activeDate ? 'text-foreground' : ''}`}
              aria-label={`${weekday}, ${dateObject(date).toLocaleDateString(undefined, { dateStyle: 'long', timeZone: APP_TIME_ZONE })}, ${taskCount} ${taskCount === 1 ? 'task' : 'tasks'}`}
              aria-pressed={activeDate}
              aria-current={currentDate ? 'date' : undefined}
              onClick={() => onSelect(date)}
              onKeyDown={(event) => {
                const offset =
                  event.key === 'ArrowRight'
                    ? 1
                    : event.key === 'ArrowLeft'
                      ? -1
                      : 0;
                if (!offset) return;
                event.preventDefault();
                const next = shiftDay(date, offset);
                onSelect(next);
                const nextIndex = (dateObject(next).getDay() + 6) % 7;
                requestAnimationFrame(() =>
                  dayButtons.current[nextIndex]?.focus(),
                );
              }}
            >
              <span className="text-[11px] font-medium leading-4">
                {weekday}
              </span>
              <span className="text-[14px] font-semibold leading-5 tabular-nums">
                {Number(date.slice(-2))}
              </span>
              <span
                aria-hidden="true"
                className={`absolute bottom-1 size-1 rounded-full ${taskCount ? 'bg-[var(--primary-text)]' : 'bg-transparent'}`}
              />
            </Button>
          );
        })}
      </fieldset>
      {layout === 'board' ? (
        <div
          ref={boardRef}
          className="upcoming-board mt-3 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-5 pt-2 [scrollbar-width:thin] [&>*]:snap-start max-[760px]:gap-3"
        >
          {dates.map((date) => (
            <DateColumn
              key={date}
              date={date}
              tasks={tasks.filter((task) => !task.done && task.date === date)}
              onEdit={onEdit}
              onComplete={onComplete}
              draggable={draggable}
              dropHint={dropHint}
            />
          ))}
        </div>
      ) : (
        <SelectedDateList
          key={selected}
          date={selected}
          tasks={tasks}
          onEdit={onEdit}
          onComplete={onComplete}
          draggable={draggable}
          dropHint={dropHint}
        />
      )}
    </section>
  );
}
