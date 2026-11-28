import { useRouter } from '@tanstack/react-router';
import { useDroppable } from '@dnd-kit/core';
import { useStore } from '@/src/store';
import { useWorkspaceSession } from '@/src/features/workspace/WorkspaceSession';
import type { Task } from '@myactivity/shared/domain';
import {
  dateObject,
  dayKey as todayKey,
  monthMatrix,
  weekNumber,
} from '@myactivity/shared/domain/dates';
import { cn } from '@/src/lib/utils';
import { projectFill } from '@/src/lib/project-colors';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/src/components/ui/popover';
import { Checkbox } from '@/src/components/ui/checkbox';
import { toast } from 'sonner';
import { MonthChip, toggleMonthTask } from './MonthChip';
import { useCalendarUI } from './calendar-ui';
import { calendarUrl } from './view-state';

/** Month view: six Monday-first week rows of day cells, each
 *  holding as many completable chips as fit, a "+N more" overflow popover, day
 *  navigation to the Day view and chip drag that reschedules by date. Mobile
 *  compacts to project-hued dots per plans/02 §4. */

const MAX_CHIPS = 6;
const MIN_DESKTOP_ROW_HEIGHT = 152;

export function MonthGrid({
  date,
  mobile,
  onEdit,
}: {
  date: string;
  mobile: boolean;
  onEdit: (task: Task) => void;
}) {
  const tasks = useStore((state) => state.tasks);
  const projects = useStore((state) => state.projects);
  const removeTask = useStore((state) => state.removeTask);
  const { hideCompleted } = useWorkspaceSession();
  const { selection, select } = useCalendarUI();
  const router = useRouter();
  const weeks = useMemo(() => monthMatrix(date), [date]);
  const rowsRef = useRef<HTMLDivElement>(null);
  const [visibleChips, setVisibleChips] = useState(0);
  useLayoutEffect(() => {
    const rows = rowsRef.current;
    if (!rows) return;
    const update = () => {
      // Reserve room for the date, cell padding and the overflow control.
      const available = mobile
        ? rows.clientHeight / 6
        : Math.max(MIN_DESKTOP_ROW_HEIGHT, rows.clientHeight / 6);
      setVisibleChips(
        Math.max(0, Math.min(MAX_CHIPS, Math.floor((available - 58) / 28))),
      );
    };
    const observer = new ResizeObserver(update);
    observer.observe(rows);
    update();
    return () => observer.disconnect();
  }, [mobile]);
  const monthPrefix = date.slice(0, 7);
  const byDay = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const task of tasks) {
      if (!task.date) continue;
      if (task.parentId) continue;
      if (hideCompleted && task.done) continue;
      const list = map.get(task.date) ?? [];
      list.push(task);
      map.set(task.date, list);
    }
    return map;
  }, [tasks, hideCompleted]);

  function deleteSelected() {
    if (selection?.kind !== 'block') return;
    const task = tasks.find((item) => item.id === selection.id);
    if (!task) return;
    select(null);
    void removeTask(task.id).then((removed) => {
      if (!removed) return;
      // The undo path re-adds the task through the same engine commit.
      const state = useStore.getState();
      toast('Task deleted', {
        action: {
          label: 'Undo',
          onClick: () =>
            void state.commit({
              projects: state.projects,
              tasks: [
                ...state.tasks,
                {
                  ...task,
                  projectId: state.projects.some(
                    (item) => item.id === task.projectId,
                  )
                    ? task.projectId
                    : null,
                },
              ],
            }),
        },
      });
    });
  }

  return (
    <div
      data-month-grid
      data-calendar-view="month"
      role="grid"
      aria-label="Month view"
      tabIndex={0}
      className="flex min-h-0 flex-1 flex-col overflow-hidden"
      onKeyDown={(event) => {
        if (event.key === 'Escape') select(null);
        if (event.key === 'Delete' || event.key === 'Backspace') {
          event.preventDefault();
          deleteSelected();
        }
      }}
    >
      <div
        className="sticky top-0 z-10 grid shrink-0 grid-cols-[32px_repeat(7,minmax(0,1fr))] bg-background max-[760px]:grid-cols-[24px_repeat(7,minmax(0,1fr))]"
        /* Month cells are div-grid columns, not a data table; the linter's
           tr/th mapping would break the layout. */
        /* eslint-disable-next-line jsx-a11y/prefer-tag-over-role */
        role="row"
      >
        <span
          aria-hidden="true"
          className="bg-muted/60 pb-3 pt-2 text-center text-[10px] font-medium text-text-tertiary"
        >
          Wk
        </span>
        {Array.from({ length: 7 }, (_, index) => {
          const day = weeks[0][index];
          return (
            <span
              key={index}
              /* Month cells are div-grid columns, not a data table; the
                 linter's tr/th mapping would break the layout. */
              /* eslint-disable-next-line jsx-a11y/prefer-tag-over-role */
              role="columnheader"
              className="pb-3 pt-2 text-center text-[11px] font-medium text-muted-foreground"
            >
              {dateObject(day).toLocaleDateString('en-US', {
                weekday: 'short',
                timeZone: 'Asia/Kolkata',
              })}
            </span>
          );
        })}
      </div>
      <div
        ref={rowsRef}
        data-month-rows
        className="grid min-h-0 flex-1 grid-rows-[repeat(6,minmax(152px,1fr))] overflow-y-auto overscroll-contain max-[760px]:grid-rows-6"
      >
        {weeks.map((week) => (
          <div
            key={week[0]}
            /* CSS grid rows are not table rows. */
            /* eslint-disable-next-line jsx-a11y/prefer-tag-over-role */
            role="row"
            className="grid min-h-0 grid-cols-[32px_repeat(7,minmax(0,1fr))] border-t border-border/70 last:border-b max-[760px]:grid-cols-[24px_repeat(7,minmax(0,1fr))]"
          >
            <span
              /* This row header belongs to the div-based calendar grid. */
              /* eslint-disable-next-line jsx-a11y/prefer-tag-over-role */
              role="rowheader"
              data-month-week={weekNumber(week[0])}
              aria-label={`Week ${weekNumber(week[0])}`}
              className="bg-muted/60 pt-2 text-center text-[10px] font-medium tabular-nums text-text-tertiary"
            >
              {weekNumber(week[0])}
            </span>
            {week.map((day) => (
              <MonthDay
                key={day}
                day={day}
                inMonth={day.slice(0, 7) === monthPrefix}
                tasks={byDay.get(day) ?? []}
                projects={projects}
                mobile={mobile}
                visibleChips={visibleChips}
                selectedId={selection?.kind === 'block' ? selection.id : null}
                onSelect={select}
                onOpen={onEdit}
                onToggleDone={toggleMonthTask}
                onOpenDay={() =>
                  void router.navigate({
                    href: calendarUrl('day', day),
                  })
                }
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function MonthDay({
  day,
  inMonth,
  tasks,
  projects,
  mobile,
  visibleChips,
  selectedId,
  onSelect,
  onOpen,
  onToggleDone,
  onOpenDay,
}: {
  day: string;
  inMonth: boolean;
  tasks: Task[];
  projects: ReturnType<typeof useStore.getState>['projects'];
  mobile: boolean;
  visibleChips: number;
  selectedId: string | null;
  onSelect: (selection: { kind: 'block'; id: string } | null) => void;
  onOpen: (task: Task) => void;
  onToggleDone: (task: Task) => Promise<void>;
  onOpenDay: () => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `month-day:${day}`,
    data: { kind: 'date', date: day },
  });
  const isToday = day === todayKey();
  const dayNumber = Number(day.slice(-2));
  const [overflowOpen, setOverflowOpen] = useState(false);
  const shown = mobile ? tasks : tasks.slice(0, visibleChips);
  const overflow = tasks.length - shown.length;
  const hues = useMemo(
    () =>
      tasks.flatMap((task) => {
        const project = projects.find((item) => item.id === task.projectId);
        return project ? [project.color] : [];
      }),
    [tasks, projects],
  );

  return (
    <div
      ref={setNodeRef}
      /* Month cells are div-grid cells, not table cells; the linter's td
         suggestion does not apply. */
      /* eslint-disable-next-line jsx-a11y/prefer-tag-over-role */
      role="gridcell"
      data-month-day={day}
      aria-label={`${dateObject(day).toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        timeZone: 'Asia/Kolkata',
      })}${inMonth ? '' : ' (outside month)'}`}
      // Cells stay out of the tab order: the day-number button and the chips
      // are the keyboard surface; this only mirrors the cell's pointer click.
      tabIndex={-1}
      className={cn(
        'relative flex min-w-0 flex-col gap-1 border-l border-border/70 px-1.5 py-1.5 last:border-r focus-visible:outline-2 focus-visible:outline-ring',
        isOver && 'ring-1 ring-inset ring-primary/40',
      )}
      onClick={(event) => {
        // Empty-cell clicks navigate to the Day view; chip and popover
        // interactions stop their own propagation.
        if (
          event.target instanceof HTMLElement &&
          event.target.closest('[data-month-chip], [data-month-overflow]')
        )
          return;
        onOpenDay();
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        onOpenDay();
      }}
    >
      <button
        type="button"
        data-month-day-number={day}
        onClick={(event) => {
          event.stopPropagation();
          onOpenDay();
        }}
        aria-label={`${dateObject(day).toLocaleDateString('en-US', {
          weekday: 'long',
          month: 'long',
          day: 'numeric',
          timeZone: 'Asia/Kolkata',
        })} — open day view`}
        className="mx-auto grid size-[22px] shrink-0 place-items-center rounded-md text-[12px] leading-none tabular-nums hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
      >
        {isToday ? (
          <span
            aria-current="date"
            className="grid size-[22px] place-items-center rounded-md bg-primary font-medium text-primary-foreground"
          >
            {dayNumber}
          </span>
        ) : (
          <span
            className={cn(
              'font-medium',
              inMonth ? 'text-foreground' : 'text-text-tertiary',
            )}
          >
            {dayNumber}
          </span>
        )}
      </button>
      {mobile ? (
        hues.length > 0 && (
          <span className="flex h-1.5 items-center justify-center gap-0.5 pb-1">
            {hues.slice(0, 3).map((color, index) => (
              <span
                key={index}
                aria-hidden="true"
                className={cn(
                  'size-1 rounded-full',
                  projectFill[color as keyof typeof projectFill],
                )}
              />
            ))}
          </span>
        )
      ) : (
        <>
          {shown.map((task) => (
            <MonthChip
              key={task.id}
              task={task}
              date={day}
              selected={selectedId === task.id}
              onSelect={() => onSelect({ kind: 'block', id: task.id })}
              onOpen={() => onOpen(task)}
              onToggleDone={onToggleDone}
            />
          ))}
          {overflow > 0 && (
            <Popover open={overflowOpen} onOpenChange={setOverflowOpen}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  data-month-overflow={day}
                  className="px-1 text-left text-[11px] leading-[16px] text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                  aria-label={`${overflow} more task${overflow === 1 ? '' : 's'} on ${day}`}
                >
                  +{overflow} more
                </button>
              </PopoverTrigger>
              <PopoverContent
                align="start"
                sideOffset={4}
                collisionPadding={12}
                className="w-[min(280px,calc(100vw-24px))] p-2"
                aria-label={`All tasks on ${day}`}
                // The popover is portaled, but React still bubbles synthetic
                // clicks up the component tree to this day cell, whose onClick
                // would navigate to the Day view. Stop the portal clicks here.
                onClick={(event) => event.stopPropagation()}
              >
                <p className="px-1 pb-1.5 text-[11px] font-medium uppercase tracking-[0.5px] text-muted-foreground">
                  {tasks.length} tasks · {day}
                </p>
                <div className="flex max-h-[320px] flex-col overflow-y-auto">
                  {tasks.map((task) => {
                    const project = projects.find(
                      (item) => item.id === task.projectId,
                    );
                    return (
                      <div
                        key={task.id}
                        className="flex items-center gap-1.5 rounded-md px-1 py-1 hover:bg-accent"
                      >
                        <Checkbox
                          checked={task.done}
                          onCheckedChange={() => void onToggleDone(task)}
                          aria-label={`${task.done ? 'Reopen' : 'Complete'} task: ${task.title}`}
                          className="size-4 rounded-full shadow-none"
                        />
                        <button
                          type="button"
                          className="min-w-0 flex-1 truncate text-left text-[13px] leading-5"
                          onClick={() => {
                            setOverflowOpen(false);
                            onOpen(task);
                          }}
                        >
                          {task.time && (
                            <span className="mr-1 tabular-nums text-muted-foreground">
                              {task.time}
                            </span>
                          )}
                          <span className={cn(task.done && 'line-through')}>
                            {task.title}
                          </span>
                        </button>
                        {project && (
                          <span
                            aria-hidden="true"
                            className={cn(
                              'size-1.5 shrink-0 rounded-full',
                              projectFill[
                                project.color as keyof typeof projectFill
                              ],
                            )}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </PopoverContent>
            </Popover>
          )}
        </>
      )}
    </div>
  );
}
