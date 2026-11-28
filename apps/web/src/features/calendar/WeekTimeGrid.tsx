import { formatDisplayTime } from '@/src/lib/display-time';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from '@tanstack/react-router';
import { cn } from '@/src/lib/utils';
import { calendarUrl } from './view-state';
import {
  APP_TIME_ZONE,
  dateLabel,
  dateObject,
  dayKey,
  shiftDay,
  weekStart,
} from '@myactivity/shared/domain/dates';
import type { Task } from '@myactivity/shared/domain';
import { useStore } from '@/src/store';
import { useWorkspaceSession } from '@/src/features/workspace/WorkspaceSession';
import { AllDayRow } from './AllDayRow';
import { QuickCreatePopover } from './QuickCreatePopover';
import { TimeGridBlock } from './TimeGridBlock';
import { useCalendarUI } from './calendar-ui';
import { useGridDroppable } from './useGridDrag';
import { packOverlaps } from './layout';
import {
  blockSpan,
  DEFAULT_SCROLL_MINUTES,
  gridYFromMinutes,
  HOUR_HEIGHT,
  keyFromMinutes,
  MINUTE_HEIGHT,
  visibleBlockEnd,
} from './time-grid';
import type { NewTaskPrefill } from './TimeGridView';

export function WeekTimeGrid({
  date,
  onEdit,
  onMoreOptions,
}: {
  date: string;
  onEdit: (task: Task) => void;
  onMoreOptions: (prefill: NewTaskPrefill) => void;
}) {
  const start = weekStart(date);
  const days = useMemo(
    () => Array.from({ length: 7 }, (_, i) => shiftDay(start, i)),
    [start],
  );
  const tasks = useStore((state) => state.tasks);
  const { hideCompleted } = useWorkspaceSession();
  const { quickCreate, openQuickCreate, closeQuickCreate, select } =
    useCalendarUI();
  const router = useRouter();
  const scroll = useRef<HTMLDivElement>(null);
  const priorScroll = useRef(0);
  // Expanding any day opens every day's all-day list so the strip reads as
  // one surface; collapsing any day closes them together.
  const [allExpanded, setAllExpanded] = useState(false);
  const anchor = useRef<DOMRect>(new DOMRect());
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (scroll.current)
      scroll.current.scrollTop = gridYFromMinutes(DEFAULT_SCROLL_MINUTES);
  }, [start]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => () => useCalendarUI.getState().closeQuickCreate(), []);
  const visible = tasks.filter((task) => !hideCompleted || !task.done);
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone: APP_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
    .format(now)
    .split(':')
    .map(Number);
  const open = (day: string, minutes: number, rect: DOMRect) => {
    anchor.current = rect;
    select({ kind: 'slot', date: day, minutes });
    openQuickCreate({
      date: day,
      start: minutes,
      end: Math.min(1440, minutes + 30),
    });
  };
  return (
    <div
      data-week-time-grid
      className="flex min-h-0 flex-1 flex-col overflow-hidden bg-background"
    >
      <div
        ref={scroll}
        className="min-h-0 flex-1 overflow-auto overscroll-contain [overflow-anchor:none]"
      >
        <div className="min-w-[840px]">
          <div
            className={
              allExpanded
                ? 'z-20 bg-background'
                : 'sticky top-0 z-20 bg-background'
            }
          >
            <div className="flex">
              <div className="w-14 shrink-0" aria-hidden="true" />
              {days.map((day) => {
                const today = day === dayKey();
                return (
                  <div
                    key={day}
                    className="flex min-w-0 flex-1 flex-col items-center gap-1 border-l border-border/50 px-2 pb-3 pt-4"
                  >
                    <span
                      className={cn(
                        'text-[11px] font-medium uppercase',
                        today ? 'text-primary-text' : 'text-muted-foreground',
                      )}
                    >
                      {dateObject(day).toLocaleDateString('en-US', {
                        weekday: 'short',
                        timeZone: APP_TIME_ZONE,
                      })}
                    </span>
                    <button
                      type="button"
                      aria-current={today ? 'date' : undefined}
                      aria-label={`Open ${dateLabel(day)}`}
                      onClick={() =>
                        void router.navigate({
                          href: calendarUrl('day', day),
                        })
                      }
                      className={cn(
                        'grid size-9 place-items-center rounded-full text-[17px] font-medium tabular-nums',
                        today
                          ? 'bg-primary text-primary-foreground'
                          : 'text-foreground hover:bg-accent',
                      )}
                    >
                      {Number(day.slice(-2))}
                    </button>
                  </div>
                );
              })}
            </div>
            <div className="flex items-stretch border-b border-border/50">
              <div className="w-14 shrink-0 px-1 pt-2 text-[10px] text-muted-foreground">
                All day
              </div>
              {days.map((day) => (
                <WeekAllDay
                  key={day}
                  date={day}
                  tasks={visible.filter(
                    (task) => task.date === day && !task.time,
                  )}
                  onEdit={onEdit}
                  expanded={allExpanded}
                  onExpandedChange={(next) => {
                    if (next) {
                      priorScroll.current = scroll.current?.scrollTop ?? 0;
                      if (scroll.current) scroll.current.scrollTop = 0;
                      setAllExpanded(true);
                    } else {
                      setAllExpanded(false);
                      requestAnimationFrame(() => {
                        if (scroll.current)
                          scroll.current.scrollTop = priorScroll.current;
                      });
                    }
                  }}
                />
              ))}
            </div>
          </div>
          <div
            className="time-grid-lines relative flex"
            style={{ height: 24 * HOUR_HEIGHT }}
          >
            <div className="relative w-14 shrink-0 bg-background">
              {Array.from({ length: 24 }, (_, hour) => (
                <span
                  key={hour}
                  aria-hidden="true"
                  className="absolute right-2 -translate-y-1/2 text-[11px] tabular-nums text-muted-foreground"
                  style={{ top: hour * HOUR_HEIGHT }}
                >
                  {hour
                    ? formatDisplayTime(`${String(hour).padStart(2, '0')}:00`)
                    : ''}
                </span>
              ))}
            </div>
            {days.map((day) => (
              <WeekTimeColumn
                key={day}
                date={day}
                tasks={visible.filter(
                  (task) => task.date === day && !!task.time,
                )}
                onEdit={onEdit}
                onOpen={open}
                nowMinutes={day === dayKey() ? time[0] * 60 + time[1] : null}
              />
            ))}
          </div>
        </div>
      </div>
      {quickCreate && days.includes(quickCreate.date) && (
        <QuickCreatePopover
          request={quickCreate}
          getAnchorRect={() =>
            quickCreate.keyboard
              ? (scroll.current
                  ?.querySelector<HTMLElement>(
                    `[data-week-grid-date="${quickCreate.date}"] [data-slot="${quickCreate.start}"]`,
                  )
                  ?.getBoundingClientRect() ?? anchor.current)
              : anchor.current
          }
          onClose={() => {
            closeQuickCreate();
            select(null);
          }}
          onMoreOptions={() => {
            const request = quickCreate;
            closeQuickCreate();
            onMoreOptions({
              date: request.date,
              time: keyFromMinutes(request.start),
              end_time:
                request.end - request.start === 30
                  ? ''
                  : keyFromMinutes(request.end),
            });
          }}
        />
      )}
    </div>
  );
}

function WeekAllDay({
  date,
  tasks,
  onEdit,
  expanded,
  onExpandedChange,
}: {
  date: string;
  tasks: Task[];
  onEdit: (task: Task) => void;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
}) {
  return (
    <div className="min-w-0 flex-1 border-l border-border/50">
      <AllDayRow
        compact
        date={date}
        tasks={tasks}
        onOpenTask={onEdit}
        expanded={expanded}
        onExpandedChange={onExpandedChange}
      />
    </div>
  );
}

function WeekTimeColumn({
  date,
  tasks,
  onEdit,
  onOpen,
  nowMinutes,
}: {
  date: string;
  tasks: Task[];
  onEdit: (task: Task) => void;
  onOpen: (date: string, minutes: number, rect: DOMRect) => void;
  nowMinutes: number | null;
}) {
  const { setNodeRef } = useGridDroppable(date);
  const projects = useStore((state) => state.projects);
  const update = useStore((state) => state.updateTask);
  const { selection, select } = useCalendarUI();
  const spans = tasks.flatMap((task) => {
    const span = blockSpan(task);
    return span ? [{ task, span }] : [];
  });
  const packed = packOverlaps(
    spans.map(({ task, span }) => ({
      id: task.id,
      start: span.start,
      end: visibleBlockEnd(span),
    })),
  );
  return (
    <div
      ref={setNodeRef}
      data-week-grid-date={date}
      className="relative min-w-0 flex-1 border-l border-border/50"
      role="grid"
      aria-label={`Schedule for ${dateLabel(date)}`}
    >
      {Array.from({ length: 48 }, (_, slot) => {
        const minutes = slot * 30;
        return (
          <button
            key={slot}
            type="button"
            data-slot={minutes}
            aria-label={`${formatDisplayTime(keyFromMinutes(minutes))}, ${dateLabel(date)}`}
            className="absolute inset-x-0 cursor-pointer focus-visible:z-20 focus-visible:bg-primary/10 focus-visible:outline-none"
            style={{ top: minutes * MINUTE_HEIGHT, height: 30 * MINUTE_HEIGHT }}
            onClick={(event) =>
              onOpen(date, minutes, event.currentTarget.getBoundingClientRect())
            }
          />
        );
      })}
      {packed.map((item) => {
        const { task, span } = spans.find(
          (entry) => entry.task.id === item.id,
        )!;
        return (
          <TimeGridBlock
            key={task.id}
            task={task}
            span={span}
            column={item.column}
            columns={item.columns}
            selected={selection?.kind === 'block' && selection.id === task.id}
            project={
              projects.find((project) => project.id === task.projectId) ?? null
            }
            onSelect={() => select({ kind: 'block', id: task.id })}
            onOpen={() => onEdit(task)}
            onMove={(start, targetDate) =>
              void update(task.id, {
                date: targetDate ?? date,
                time: keyFromMinutes(start),
                end_time: task.end_time
                  ? keyFromMinutes(span.end + start - span.start)
                  : null,
              })
            }
            onResize={(end) =>
              void update(task.id, {
                end_time: end - span.start >= 30 ? keyFromMinutes(end) : null,
              })
            }
          />
        );
      })}
      {nowMinutes !== null && (
        <div
          data-now-line
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 z-10 h-[2px] bg-now-line"
          style={{ top: nowMinutes * MINUTE_HEIGHT }}
        >
          <span className="absolute -left-1 -top-1 size-2.5 rounded-full bg-now-line" />
        </div>
      )}
    </div>
  );
}
