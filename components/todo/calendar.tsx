'use client';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useDroppable } from '@dnd-kit/core';
import { Inbox } from 'lucide-react';
import { addDays, dateLabel, weekStart } from '@/lib/core/dates';
import { project } from '@/lib/core/recurrence';
import {
  SortableContext,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { Empty } from '@/components/ui/empty';
import { sortTasks, visibleTasks } from '@/lib/core/views';
import type { Snapshot, Task } from '@/lib/core/types';
import { TaskRow } from './task-row';
import type { MenuAction } from './primitives';
import type { Dispatch } from './organization';
import { useUI } from '@/lib/ui-store';
import { useEffect, useRef } from 'react';
function DropLane({
  date,
  time,
  children,
  className = '',
}: {
  date: string | null;
  time?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `schedule:${date ?? 'none'}:${time ?? 'date'}`,
    data: { kind: 'schedule', date, time: time ?? null },
  });
  return (
    <div
      ref={setNodeRef}
      className={`${className} ${isOver ? 'drop-over' : ''}`}
      aria-label={
        time
          ? `${date} at ${time}`
          : date
            ? `${date} date-only`
            : 'Unscheduled tasks'
      }
    >
      {children}
    </div>
  );
}
export function Calendar({
  snapshot,
  current,
  dispatch,
  actions,
}: {
  snapshot: Snapshot;
  current: string;
  dispatch: Dispatch;
  actions: (t: Task) => MenuAction[];
}) {
  const ui = useUI(),
    mode = ui.mode,
    anchor = ui.calendarDate ?? current,
    scroll = useRef<HTMLDivElement>(null),
    count = mode === 'week' ? 7 : 3;
  const start =
      mode === 'week'
        ? weekStart(anchor, snapshot.preferences[0].weekStart)
        : anchor,
    end = addDays(start, count - 1),
    days = Array.from({ length: count }, (_, i) => addDays(start, i));
  const calendarSnapshot = {
    ...snapshot,
    tasks: project(snapshot, start, end),
  };
  const tasks = visibleTasks(calendarSnapshot, 'calendar', current, start, end);
  useEffect(() => {
    if (scroll.current) scroll.current.scrollTop = 7 * 64;
  }, [mode]);
  const row = (t: Task) => (
    <TaskRow
      key={t.id}
      task={t}
      snapshot={calendarSnapshot}
      current={current}
      dispatch={dispatch}
      actions={actions(t)}
      compact
    />
  );
  if (mode === 'list') {
    const dayTasks = sortTasks(
      tasks.filter((t) => t.plannedDate === anchor),
      ui.sort,
    );
    return (
      <div className="agenda-scroll">
        <Card className="agenda-card">
          <h2>
            {new Intl.DateTimeFormat('en', {
              weekday: 'long',
              month: 'short',
              day: 'numeric',
              timeZone: 'UTC',
            }).format(new Date(anchor + 'T12:00:00Z'))}
            <span>{dayTasks.length}</span>
          </h2>
          <SortableContext
            items={dayTasks.map((t) => `task:${t.id}`)}
            strategy={verticalListSortingStrategy}
          >
            {dayTasks.map((t) => (
              <TaskRow
                key={t.id}
                task={t}
                snapshot={calendarSnapshot}
                current={current}
                dispatch={dispatch}
                actions={actions(t)}
              />
            ))}
          </SortableContext>
          {!dayTasks.length && (
            <Empty className="agenda-empty">
              <p>No tasks for this day.</p>
              <span>Add a task above to plan your day.</span>
            </Empty>
          )}
        </Card>
      </div>
    );
  }
  return (
    <div className="calendar-layout">
      <section className="calendar-main">
        <div
          className={`calendar-scroller ${mode === 'week' ? 'week-calendar' : ''}`}
        >
          <div
            className="calendar-days"
            style={{
              gridTemplateColumns: `48px repeat(${count},minmax(110px,1fr))`,
            }}
          >
            <span />
            {days.map((d) => (
              <Button
                variant="ghost"
                onClick={() => ui.set({ calendarDate: d })}
                key={d}
                className={`day-heading ${d === current ? 'current-day' : ''}`}
              >
                <span>
                  {new Intl.DateTimeFormat('en', {
                    weekday: 'short',
                    timeZone: 'UTC',
                  }).format(new Date(d + 'T12:00:00Z'))}
                </span>
                <strong>{Number(d.slice(-2))}</strong>
              </Button>
            ))}
          </div>
          <div
            className="calendar-all-day"
            style={{
              gridTemplateColumns: `48px repeat(${count},minmax(110px,1fr))`,
            }}
          >
            <span className="lane-label">
              Date
              <br />
              only
            </span>
            {days.map((d) => (
              <DropLane key={d} date={d} className="all-day-lane">
                {tasks
                  .filter((t) => t.plannedDate === d && !t.plannedTime)
                  .map(row)}
              </DropLane>
            ))}
          </div>
          <div className="hour-scroll" ref={scroll}>
            <div
              className="hour-grid"
              style={{
                gridTemplateColumns: `48px repeat(${count},minmax(110px,1fr))`,
              }}
            >
              <div className="hour-labels">
                {Array.from({ length: 24 }, (_, h) => (
                  <span key={h} style={{ top: h * 64 }}>
                    {snapshot.preferences[0].hourCycle === 'h12'
                      ? `${h % 12 || 12}${h < 12 ? 'a' : 'p'}`
                      : `${String(h).padStart(2, '0')}:00`}
                  </span>
                ))}
              </div>
              {days.map((d) => (
                <div key={d} className="day-grid">
                  {Array.from({ length: 96 }, (_, i) => (
                    <DropLane
                      key={i}
                      date={d}
                      time={`${String(Math.floor(i / 4)).padStart(2, '0')}:${String((i % 4) * 15).padStart(2, '0')}`}
                      className={`quarter-slot ${i % 4 === 0 ? 'hour-start' : ''}`}
                    />
                  ))}
                  {tasks
                    .filter((t) => t.plannedDate === d && t.plannedTime)
                    .map((t, _, sameDay) => {
                      const [h, m] = t.plannedTime!.split(':').map(Number);
                      const overlapping = sameDay.filter(
                        (other) =>
                          Math.abs(
                            Number(other.plannedTime!.slice(0, 2)) * 60 +
                              Number(other.plannedTime!.slice(3)) -
                              (h * 60 + m),
                          ) < 25,
                      );
                      const index = overlapping.findIndex((o) => o.id === t.id);
                      return (
                        <div
                          className="timed-marker"
                          key={t.id}
                          style={{
                            top: (h + m / 60) * 64,
                            left: `${(index * 100) / overlapping.length}%`,
                            width: `${100 / overlapping.length}%`,
                          }}
                        >
                          {row(t)}
                        </div>
                      );
                    })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
      <Card
        className="unscheduled-panel gap-0 rounded-none py-0 ring-0"
        as="aside"
      >
        <h3>
          <Inbox size={16} />
          Unscheduled
        </h3>
        <p>Drag a task onto a day or time.</p>
        <DropLane date={null} className="unscheduled-list">
          {tasks.filter((t) => !t.plannedDate).map(row)}
          {!tasks.some((t) => !t.plannedDate) && (
            <div className="calendar-empty">Everything has a place.</div>
          )}
        </DropLane>
      </Card>
      <span className="sr-only">
        {dateLabel(start, current)} to {dateLabel(end, current)}
      </span>
    </div>
  );
}
