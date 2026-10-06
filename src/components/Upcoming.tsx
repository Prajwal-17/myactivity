import {
  APP_TIME_ZONE,
  dateLabel,
  dateObject,
  dayKey,
  shiftDay,
  weekNumber,
  weekStart,
} from '@/src/lib/dates';
import type { Project, Task } from '@/src/types';
import type { HierarchyTarget } from '@/src/lib/task-hierarchy';
import { useDroppable } from '@dnd-kit/core';
import {
  SortableContext,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import {
  ChevronLeft,
  ChevronRight,
  Columns3,
  List,
  Plus,
} from '@/src/components/ui/icons';
import { useEffect, useRef, useState } from 'react';
import { ProjectTaskList } from './ProjectTaskList';
import { TaskComposer } from './TaskComposer';
import { TaskRow } from './TaskRow';
import { Button } from './ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';

function DateColumn({
  date,
  tasks,
  onEdit,
  onComplete,
  draggable,
  dropHint,
  subtasksExpanded,
  hideCompletedSubtasks,
}: {
  date: string;
  tasks: Task[];
  onEdit: (task: Task) => void;
  onComplete: (task: Task) => Promise<void>;
  draggable: boolean;
  dropHint?: HierarchyTarget | null;
  subtasksExpanded?: boolean;
  hideCompletedSubtasks: boolean;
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
      className={`upcoming-column min-h-[260px] w-[260px] shrink-0 rounded-lg pb-3 transition-colors min-[1500px]:w-[280px] max-[760px]:w-[calc(100vw-48px)] motion-reduce:transition-none ${isOver ? 'bg-accent/50' : ''}`}
      aria-label={`${fullDate} tasks`}
    >
      <h2 className="flex items-baseline gap-2 pb-3 text-[14px] font-semibold text-foreground">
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
          {tasks.map((task) => (
            <TaskRow
              key={`${task.id}:${subtasksExpanded ?? 'local'}`}
              task={task}
              onEdit={() => onEdit(task)}
              onComplete={() => onComplete(task)}
              draggable={draggable}
              dropHint={dropHint}
              subtasksExpanded={subtasksExpanded}
              board
              hideDate
              hideCompletedSubtasks={hideCompletedSubtasks}
              className="rounded-xl border border-border bg-card px-3 shadow-sm [&_.task-row]:min-h-0 [&_.task-row]:gap-2 [&_.task-row]:border-0 [&_.task-row]:py-2 [&_.task-heading]:flex-wrap [&_.task-heading]:gap-x-2 [&_.task-heading]:min-h-0 [&_.task-main]:min-h-6 [&_.task-main]:flex-none [&_.task-main]:max-w-[calc(100%-36px)] [&_.task-meta]:ml-0 [&_.task-meta]:min-h-5 [&_.task-meta]:w-full [&_.task-meta]:max-w-none [&_.task-meta]:flex-row [&_.task-meta]:items-center [&_.task-meta]:justify-start [&_.task-meta]:gap-3 [&_.task-meta]:pl-0 [&_.task-meta]:leading-5 [&_.project-tag]:leading-5 [&_.task-name]:whitespace-normal [&_.task-name]:text-[16px]"
            />
          ))}
        </div>
      </SortableContext>
      {adding ? (
        <div className="mt-3">
          <TaskComposer
            onClose={() => setAdding(false)}
            defaultDate={date}
            continueAfterAdd
          />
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
  subtasksExpanded,
  projects,
  groupByProject,
  hideCompleted,
}: {
  date: string;
  tasks: Task[];
  onEdit: (task: Task) => void;
  onComplete: (task: Task) => Promise<void>;
  draggable: boolean;
  dropHint?: HierarchyTarget | null;
  subtasksExpanded?: boolean;
  projects: Project[];
  groupByProject: boolean;
  hideCompleted: boolean;
}) {
  const [adding, setAdding] = useState(false);
  const dayTasks = tasks.filter(
    (task) => task.date === date && (!hideCompleted || !task.done),
  );
  const { setNodeRef, isOver, active } = useDroppable({
    id: `date:${date}`,
    data: { kind: 'date', date },
  });
  const fullDate = dateObject(date).toLocaleDateString(undefined, {
    dateStyle: 'full',
    timeZone: APP_TIME_ZONE,
  });
  const selectedDayLabel = dateObject(date).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    timeZone: APP_TIME_ZONE,
  });
  const openCount = dayTasks.filter((task) => !task.done).length;
  const selectedIsToday = date === dayKey();

  return (
    <section
      id={`upcoming-day-panel-${date}`}
      role="tabpanel"
      ref={setNodeRef}
      className={`upcoming-day-list mt-3 min-h-[180px] min-w-0 rounded-lg transition-colors motion-reduce:transition-none ${isOver ? 'bg-accent/35' : ''}`}
      aria-label={`${fullDate} tasks`}
    >
      <div className="mb-2 flex min-h-9 items-center justify-between gap-3">
        <h2 className="flex min-w-0 items-baseline gap-2 text-[14px] font-medium text-foreground">
          <span className="min-w-0 truncate max-[760px]:hidden">
            {selectedDayLabel}
            {selectedIsToday ? ' · Today' : ''}
          </span>
          <span className="min-[761px]:hidden">Tasks</span>
          <span className="shrink-0 text-[11px] font-normal text-muted-foreground">
            {openCount} open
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
          <TaskComposer
            onClose={() => setAdding(false)}
            defaultDate={date}
            continueAfterAdd
          />
        </div>
      )}
      <ProjectTaskList
        tasks={dayTasks}
        projects={projects}
        grouped={groupByProject}
        onEdit={onEdit}
        onComplete={onComplete}
        draggable={draggable}
        dropHint={dropHint}
        subtasksExpanded={subtasksExpanded}
        hideTaskDate
        hideCompletedSubtasks={hideCompleted}
      />
      {!dayTasks.length && !adding && (
        <div className="py-10 text-center">
          <p className="text-[14px] font-medium text-foreground">
            {active ? 'Drop a task here' : 'Nothing scheduled.'}
          </p>
          {!active && (
            <>
              <p className="mt-1 text-[13px] text-muted-foreground">
                No tasks for {dateLabel(date)}.
              </p>
              <Button
                variant="ghost"
                size="sm"
                className="mt-2 text-[13px] font-medium text-[var(--primary-text)] hover:bg-[var(--task-hover)] hover:text-[var(--primary-text)]"
                onClick={() => setAdding(true)}
              >
                Add a task
              </Button>
            </>
          )}
        </div>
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
  subtasksExpanded,
  projects,
  groupByProject,
  hideCompleted,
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
  subtasksExpanded?: boolean;
  projects: Project[];
  groupByProject: boolean;
  hideCompleted: boolean;
}) {
  const boardRef = useRef<HTMLDivElement>(null);
  const dayButtons = useRef<Array<HTMLButtonElement | null>>([]);
  const firstDay = weekStart(selected);
  const dates = Array.from({ length: 7 }, (_, index) =>
    shiftDay(firstDay, index),
  );
  const today = dayKey();
  const rangeLabel = `${dateObject(dates[0]).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    timeZone: APP_TIME_ZONE,
  })} – ${dateObject(dates[6]).toLocaleDateString(undefined, {
    month: dates[0].slice(0, 7) === dates[6].slice(0, 7) ? undefined : 'short',
    day: 'numeric',
    timeZone: APP_TIME_ZONE,
  })}`;
  const firstMonth = dateObject(dates[0]).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: APP_TIME_ZONE,
  });
  const lastMonth = dateObject(dates[6]).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: APP_TIME_ZONE,
  });
  const monthLabel =
    firstMonth === lastMonth ? firstMonth : `${firstMonth} – ${lastMonth}`;
  const weekOpenCount = tasks.filter(
    (task) =>
      !task.done &&
      task.date !== null &&
      task.date >= dates[0] &&
      task.date <= dates[6],
  ).length;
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
      className="upcoming-calendar mt-3 min-w-0"
      aria-label="Weekly schedule"
    >
      {layout === 'board' ? (
        <div className="flex min-h-8 items-center justify-between gap-2 border-b border-border pb-2">
          <p className="min-w-0 truncate text-[12px] text-muted-foreground">
            <span className="font-medium text-foreground">
              Week {weekNumber(firstDay)}
            </span>{' '}
            <span className="max-[420px]:hidden">· {rangeLabel}</span>
          </p>
          <div className="hidden shrink-0 items-center gap-0.5 min-[761px]:flex">
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-[11px] text-muted-foreground"
              onClick={() => onSelect(dayKey())}
            >
              Today
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="size-7"
              aria-label="Previous week"
              onClick={() => onSelect(shiftDay(selected, -7))}
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="size-7"
              aria-label="Next week"
              onClick={() => onSelect(shiftDay(selected, 7))}
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
          <div className="hidden shrink-0 items-center gap-0.5 max-[760px]:flex">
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
      ) : (
        <div
          data-upcoming-list-column
          className="mx-auto min-w-0 w-full min-[761px]:max-w-[700px]"
        >
          <header className="upcoming-editorial-header hidden min-[761px]:block">
            <div className="flex items-center gap-3 text-[11px] font-[650] uppercase tracking-[0.09em] text-muted-foreground">
              <span>Week {weekNumber(firstDay)}</span>
              <span className="h-px flex-1 bg-border" aria-hidden="true" />
              <span>{weekOpenCount} open</span>
            </div>
            <h2 className="mt-3 text-[26px] font-[650] leading-[1.3] tracking-[-0.7px] text-foreground">
              {rangeLabel}
            </h2>
            <p className="mt-1 text-[13px] text-muted-foreground">
              {monthLabel}
            </p>
            <div className="editorial-week-toolbar mt-4 flex min-h-8 items-center gap-1 pb-3">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="text-muted-foreground hover:bg-[var(--task-hover)] hover:text-foreground"
                    aria-label="Previous week"
                    onClick={() => onSelect(shiftDay(selected, -7))}
                  >
                    <ChevronLeft className="size-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom" sideOffset={6}>
                  Previous week
                </TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="text-muted-foreground hover:bg-[var(--task-hover)] hover:text-foreground"
                    aria-label="Next week"
                    onClick={() => onSelect(shiftDay(selected, 7))}
                  >
                    <ChevronRight className="size-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom" sideOffset={6}>
                  Next week
                </TooltipContent>
              </Tooltip>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 px-2 text-[12px] font-medium text-muted-foreground hover:bg-[var(--task-hover)] hover:text-foreground"
                onClick={() => onSelect(dayKey())}
              >
                Today
              </Button>
              <div
                className="ml-auto flex items-center gap-1"
                aria-label="Week view"
              >
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="text-[var(--primary-text)] hover:bg-[var(--task-hover)] hover:text-[var(--primary-text)]"
                      aria-label="List view"
                      aria-pressed="true"
                      onClick={() => onLayoutChange('list')}
                    >
                      <List className="size-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" sideOffset={6}>
                    List view
                  </TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="text-muted-foreground hover:bg-[var(--task-hover)] hover:text-foreground"
                      aria-label="Kanban view"
                      aria-pressed="false"
                      onClick={() => onLayoutChange('board')}
                    >
                      <Columns3 className="size-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" sideOffset={6}>
                    Kanban view
                  </TooltipContent>
                </Tooltip>
              </div>
            </div>
          </header>
          <div className="hidden min-h-8 items-center justify-between gap-2 border-b border-border pb-2 max-[760px]:flex">
            <p className="min-w-0 truncate text-[12px] text-muted-foreground">
              <span className="font-medium text-foreground">
                Week {weekNumber(firstDay)}
              </span>{' '}
              <span className="max-[420px]:hidden">· {rangeLabel}</span>
            </p>
            <div className="flex shrink-0 items-center gap-0.5">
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
          <div
            role="tablist"
            aria-label={`Week of ${dateObject(dates[0]).toLocaleDateString('en-US', { dateStyle: 'long', timeZone: APP_TIME_ZONE })}`}
            className="m-0 grid min-w-0 grid-cols-7 gap-1.5 border-x-0 border-y border-solid border-border px-0 py-3 max-[760px]:gap-0.5 max-[390px]:-mx-2 max-[390px]:gap-0"
          >
            {dates.map((date, index) => {
              const weekday = dateObject(date).toLocaleDateString('en-US', {
                weekday: 'short',
                timeZone: APP_TIME_ZONE,
              });
              const taskCount = tasks.filter(
                (task) => task.date === date,
              ).length;
              const currentDate = date === today;
              const activeDate = date === selected;
              const accessibleDate = dateObject(date).toLocaleDateString(
                'en-US',
                {
                  weekday: 'long',
                  month: 'long',
                  day: 'numeric',
                  timeZone: APP_TIME_ZONE,
                },
              );
              return (
                <Button
                  key={date}
                  ref={(element) => {
                    dayButtons.current[index] = element;
                  }}
                  data-week-date={date}
                  variant="ghost"
                  role="tab"
                  className={`relative h-[58px] min-h-11 w-full min-w-0 flex-col gap-0.5 rounded-lg px-1 py-1 hover:bg-[var(--task-hover)] focus-visible:ring-[color:var(--ring)] ${activeDate || currentDate ? 'text-[var(--primary-text)] hover:text-[var(--primary-text)]' : 'text-muted-foreground hover:text-muted-foreground'}`}
                  aria-label={`${accessibleDate}, ${taskCount} ${taskCount === 1 ? 'task' : 'tasks'}`}
                  aria-selected={activeDate}
                  aria-current={currentDate ? 'date' : undefined}
                  aria-controls={
                    activeDate ? `upcoming-day-panel-${date}` : undefined
                  }
                  tabIndex={activeDate ? 0 : -1}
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
                  <span className="text-[10px] font-[650] uppercase leading-4 tracking-[0.09em]">
                    {weekday}
                  </span>
                  <span className="relative leading-none">
                    {currentDate && !activeDate && (
                      <span
                        data-today-dot
                        className="absolute -top-0.5 left-1/2 size-1 -translate-x-1/2 rounded-full bg-[var(--primary-text)]"
                        aria-hidden="true"
                      />
                    )}
                    <span
                      className={`block pt-1.5 text-[20px] leading-6 tabular-nums ${activeDate ? 'font-[700]' : 'font-[550]'}`}
                    >
                      {Number(date.slice(-2))}
                    </span>
                  </span>
                  {activeDate && (
                    <span
                      data-selected-underline
                      className="absolute -bottom-[13px] left-[30%] right-[30%] h-0.5 bg-[var(--primary-text)]"
                      aria-hidden="true"
                    />
                  )}
                </Button>
              );
            })}
          </div>
          <SelectedDateList
            key={selected}
            date={selected}
            tasks={tasks}
            onEdit={onEdit}
            onComplete={onComplete}
            draggable={draggable}
            dropHint={dropHint}
            subtasksExpanded={subtasksExpanded}
            projects={projects}
            groupByProject={groupByProject}
            hideCompleted={hideCompleted}
          />
        </div>
      )}
      {layout === 'board' ? (
        <div
          ref={boardRef}
          className="upcoming-board mt-2 flex snap-x snap-mandatory gap-3 overflow-x-auto pb-5 pt-2 [scrollbar-width:thin] [&>*]:snap-start"
        >
          {dates.map((date) => (
            <DateColumn
              key={date}
              date={date}
              tasks={tasks.filter(
                (task) => task.date === date && (!hideCompleted || !task.done),
              )}
              onEdit={onEdit}
              onComplete={onComplete}
              draggable={draggable}
              dropHint={dropHint}
              hideCompletedSubtasks={hideCompleted}
            />
          ))}
        </div>
      ) : null}
    </section>
  );
}
