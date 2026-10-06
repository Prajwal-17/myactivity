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
import { Plus } from '@/src/components/ui/icons';
import { motion, useReducedMotion, type PanInfo } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { ProjectTaskList } from './ProjectTaskList';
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
  return (
    <section
      ref={setNodeRef}
      className={`upcoming-day-list mt-3 min-h-[180px] min-w-0 rounded-lg transition-colors motion-reduce:transition-none ${isOver ? 'bg-accent/35' : ''}`}
      aria-label={`${fullDate} tasks`}
    >
      <div className="mb-2 hidden min-h-9 items-center justify-between gap-3">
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
        grouped
        onEdit={onEdit}
        onComplete={onComplete}
        draggable={draggable}
        dropHint={dropHint}
        subtasksExpanded={subtasksExpanded}
        hideTaskDate
        hideCompletedSubtasks={hideCompleted}
      />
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
  tasks,
  onEdit,
  onComplete,
  draggable,
  dropHint,
  subtasksExpanded,
  projects,
  hideCompleted,
  mobile,
}: {
  selected: string;
  onSelect: (date: string) => void;
  layout: 'list' | 'board';
  tasks: Task[];
  onEdit: (task: Task) => void;
  onComplete: (task: Task) => Promise<void>;
  draggable: boolean;
  dropHint?: HierarchyTarget | null;
  subtasksExpanded?: boolean;
  projects: Project[];
  hideCompleted: boolean;
  mobile: boolean;
}) {
  const boardRef = useRef<HTMLDivElement>(null);
  const dayButtons = useRef<Array<HTMLButtonElement | null>>([]);
  const reduceMotion = useReducedMotion();
  const [weekDirection, setWeekDirection] = useState<-1 | 0 | 1>(0);
  const firstDay = weekStart(selected);
  const dates = Array.from({ length: 7 }, (_, index) =>
    shiftDay(firstDay, index),
  );
  const lastDay = dates[6];
  const weekTasks = tasks.filter(
    (task) => task.date && task.date >= firstDay && task.date <= lastDay,
  );
  const today = dayKey();
  const weekLabel = `Week ${weekNumber(firstDay)}, ${dateObject(firstDay).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: APP_TIME_ZONE })} to ${dateObject(lastDay).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: APP_TIME_ZONE })}`;
  function swipeWeek(info: PanInfo) {
    if (!mobile || layout !== 'list') return;
    const enoughDistance = Math.abs(info.offset.x) >= 48;
    const enoughVelocity = Math.abs(info.velocity.x) >= 450;
    if (!enoughDistance && !enoughVelocity) return;
    const travel =
      Math.abs(info.offset.x) >= 8 ? info.offset.x : info.velocity.x;
    const direction = travel < 0 ? 1 : -1;
    setWeekDirection(direction);
    onSelect(shiftDay(selected, direction * 7));
  }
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
    <section className="upcoming-calendar min-w-0" aria-label="Weekly schedule">
      {layout === 'list' && (
        <div className="relative overflow-hidden border-x-0 border-y border-solid border-border max-[760px]:mx-1">
          <span id="week-swipe-hint" className="sr-only">
            Swipe left or right to change one week.
          </span>
          <span className="sr-only" aria-live="polite">
            {weekLabel}
          </span>
          <motion.div
            key={firstDay}
            data-week-swipe
            role="tablist"
            aria-label={`Week of ${dateObject(dates[0]).toLocaleDateString('en-US', { dateStyle: 'long', timeZone: APP_TIME_ZONE })}`}
            aria-describedby={mobile ? 'week-swipe-hint' : undefined}
            className="m-0 grid min-w-0 grid-cols-7 gap-1.5 px-0 py-3 max-[760px]:gap-0.5 max-[760px]:py-2 max-[390px]:gap-0"
            initial={
              mobile && weekDirection && !reduceMotion
                ? {
                    opacity: 0.72,
                    transform: `translateX(${weekDirection * 24}px)`,
                  }
                : false
            }
            animate={{ opacity: 1, transform: 'translateX(0px)' }}
            transition={{
              duration: reduceMotion ? 0 : 0.18,
              ease: [0.16, 1, 0.3, 1],
            }}
            drag={mobile && !reduceMotion ? 'x' : false}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.16}
            dragMomentum={false}
            dragSnapToOrigin
            dragTransition={{ bounceStiffness: 520, bounceDamping: 38 }}
            onDragEnd={(_, info) => swipeWeek(info)}
            onPanEnd={
              mobile && reduceMotion ? (_, info) => swipeWeek(info) : undefined
            }
            onAnimationComplete={() => setWeekDirection(0)}
            style={{ touchAction: mobile ? 'pan-y' : undefined }}
          >
            {dates.map((date, index) => {
              const weekday = dateObject(date).toLocaleDateString('en-US', {
                weekday: 'short',
                timeZone: APP_TIME_ZONE,
              });
              const taskCount = weekTasks.filter(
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
                  className={`relative h-[58px] min-h-11 w-full min-w-0 flex-col gap-0.5 rounded-lg px-1 py-1 hover:bg-[var(--task-hover)] focus-visible:ring-[color:var(--ring)] max-[760px]:h-12 ${activeDate || currentDate ? 'text-[var(--primary-text)] hover:text-[var(--primary-text)]' : 'text-muted-foreground hover:text-muted-foreground'}`}
                  aria-label={`${accessibleDate}, ${taskCount} ${taskCount === 1 ? 'task' : 'tasks'}`}
                  aria-selected={activeDate}
                  aria-current={currentDate ? 'date' : undefined}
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
                    setWeekDirection(0);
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
                      className={`block pt-1.5 text-[20px] leading-6 tabular-nums max-[760px]:pt-1 max-[760px]:text-[18px] max-[760px]:leading-5 ${activeDate ? 'font-[700]' : 'font-[550]'}`}
                    >
                      {Number(date.slice(-2))}
                    </span>
                  </span>
                  {activeDate && (
                    <span
                      data-selected-underline
                      className="absolute -bottom-[13px] left-[30%] right-[30%] h-0.5 bg-[var(--primary-text)] max-[760px]:-bottom-[9px]"
                      aria-hidden="true"
                    />
                  )}
                </Button>
              );
            })}
          </motion.div>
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
              tasks={weekTasks.filter(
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
      ) : (
        <motion.div
          key={firstDay}
          data-week-task-list
          initial={
            mobile && weekDirection && !reduceMotion
              ? {
                  opacity: 0,
                  transform: `translateX(${weekDirection * 12}px)`,
                }
              : false
          }
          animate={{ opacity: 1, transform: 'translateX(0px)' }}
          transition={{
            duration: reduceMotion ? 0 : 0.16,
            ease: [0.16, 1, 0.3, 1],
          }}
        >
          <SelectedDateList
            key={selected}
            date={selected}
            tasks={weekTasks}
            onEdit={onEdit}
            onComplete={onComplete}
            draggable={draggable}
            dropHint={dropHint}
            subtasksExpanded={subtasksExpanded}
            projects={projects}
            hideCompleted={hideCompleted}
          />
        </motion.div>
      )}
    </section>
  );
}
