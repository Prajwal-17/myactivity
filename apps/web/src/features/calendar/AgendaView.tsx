import { useStore } from '@/src/store';
import { useWorkspaceSession } from '@/src/features/workspace/WorkspaceSession';
import type { Task } from '@myactivity/shared/domain';
import {
  APP_TIME_ZONE,
  dateObject,
  dayKey as todayKey,
  shiftDay,
} from '@myactivity/shared/domain/dates';
import { cn } from '@/src/lib/utils';
import {
  SortableContext,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { TaskRow } from '@/src/components/TaskRow';
import type { HierarchyTarget } from '@myactivity/shared/domain/task-hierarchy';
import { useEffect, useMemo, useRef, useState } from 'react';

/** Agenda view — "All tasks" (plans/03 §4): one continuous grouped list
 *  forward from the viewed date. Days carry sticky headers; empty days show a
 *  quiet "Nothing planned" row. The list grows in 30-day windows through an
 *  infinite-scroll sentinel, with a button as the a11y fallback. */

const WINDOW_DAYS = 30;
const FALLBACK_DAYS = 14;

export function AgendaView({
  date,
  onEdit,
  onComplete,
  dropHint,
}: {
  date: string;
  onEdit: (task: Task) => void;
  onComplete: (task: Task) => Promise<void>;
  dropHint?: HierarchyTarget | null;
}) {
  const tasks = useStore((state) => state.tasks);
  const { hiddenProjects, hideCompleted } = useWorkspaceSession();
  const [windowedDate, setWindowedDate] = useState(date);
  const [days, setDays] = useState(WINDOW_DAYS);
  const sentinel = useRef<HTMLDivElement>(null);

  // A moved start date (toolbar J/K or a direct jump) re-arms the 30-day
  // window during render, so the view always covers its first 30 days and a
  // grown window never survives a date change.
  if (windowedDate !== date) {
    setWindowedDate(date);
    setDays(WINDOW_DAYS);
  }

  useEffect(() => {
    const node = sentinel.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting))
          setDays((count) => count + WINDOW_DAYS);
      },
      { rootMargin: '240px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const visible = useMemo(
    () =>
      tasks.filter(
        (task) =>
          !task.parentId &&
          !hiddenProjects.includes(task.projectId ?? '') &&
          (!hideCompleted || !task.done),
      ),
    [tasks, hiddenProjects, hideCompleted],
  );
  const byDay = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const task of visible) {
      if (!task.date) continue;
      const list = map.get(task.date) ?? [];
      list.push(task);
      map.set(task.date, list);
    }
    return map;
  }, [visible]);
  const dates = useMemo(
    () => Array.from({ length: days }, (_, index) => shiftDay(date, index)),
    [date, days],
  );

  return (
    <div
      data-agenda-view
      data-calendar-view="agenda"
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="mx-auto w-full max-w-[840px] flex-1 px-1 pb-6 max-[760px]:px-0">
        {dates.map((day) => {
          const dayTasks = byDay.get(day) ?? [];
          return (
            <section key={day} data-agenda-day={day}>
              <AgendaDayHeader
                day={day}
                count={dayTasks.length}
                isToday={day === todayKey()}
              />
              <div className="pb-3">
                {dayTasks.length === 0 ? (
                  <p className="px-1 py-2 text-[13px] leading-5 text-text-tertiary">
                    Nothing planned
                  </p>
                ) : (
                  <SortableContext
                    items={dayTasks.map((task) => task.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    {dayTasks.map((task) => (
                      <TaskRow
                        key={task.id}
                        task={task}
                        onEdit={onEdit}
                        onComplete={onComplete}
                        draggable
                        dropHint={dropHint}
                        hideDate
                      />
                    ))}
                  </SortableContext>
                )}
              </div>
            </section>
          );
        })}
        <div ref={sentinel} data-agenda-sentinel aria-hidden="true" />
        <button
          type="button"
          data-agenda-more
          className="mx-auto block rounded-full border border-border px-4 py-1.5 text-[12px] text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          onClick={() => setDays((count) => count + FALLBACK_DAYS)}
        >
          Show two more weeks
        </button>
      </div>
    </div>
  );
}

function AgendaDayHeader({
  day,
  count,
  isToday,
}: {
  day: string;
  count: number;
  isToday: boolean;
}) {
  const today = todayKey();
  const weekday = dateObject(day).toLocaleDateString('en-US', {
    weekday: 'long',
    timeZone: APP_TIME_ZONE,
  });
  const monthDay = dateObject(day).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    timeZone: APP_TIME_ZONE,
  });
  const label =
    day === today
      ? `Today · ${monthDay}`
      : day === shiftDay(today, 1)
        ? `Tomorrow · ${monthDay}`
        : `${weekday} · ${monthDay}`;
  return (
    <header
      data-agenda-header={day}
      className={cn(
        // The fixed top bar is 48px tall; day headers stick just below it.
        'sticky top-12 z-10 flex items-baseline gap-2 bg-background/95 px-1 py-2.5 backdrop-blur-sm',
        isToday && '[&_[data-agenda-title]]:text-primary-text',
      )}
    >
      <h3
        data-agenda-title={day}
        className="text-[14px] font-semibold leading-5 text-foreground"
      >
        {label}
      </h3>
      {count > 0 && (
        <span
          className="text-[11px] tabular-nums text-muted-foreground"
          aria-label={`${count} task${count === 1 ? '' : 's'}`}
        >
          {count}
        </span>
      )}
    </header>
  );
}
