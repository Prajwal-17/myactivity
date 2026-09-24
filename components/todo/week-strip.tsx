'use client';
import { useRef } from 'react';
import { Button } from '@/components/ui/button';
import { addDays, weekStart } from '@/lib/core/dates';
import { project } from '@/lib/core/recurrence';
import type { Snapshot } from '@/lib/core/types';

export function WeekStrip({
  snapshot,
  current,
  selected,
  onSelect,
}: {
  snapshot: Snapshot;
  current: string;
  selected: string;
  onSelect: (date: string) => void;
}) {
  const start = weekStart(selected, snapshot.preferences[0].weekStart);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const tasks = project(snapshot, start, days[6]).filter(
    (task) => !task.deletedAt && task.status === 'open',
  );
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
  return (
    <section
      className="focus-week shrink-0 px-2 py-1"
      aria-label="Choose a day"
    >
      <fieldset
        className="m-0 grid min-w-0 grid-cols-7 gap-1 border-0 p-0"
        aria-label="Days of the week"
      >
        {days.map((day, i) => (
          <Button
            key={day}
            ref={(el) => {
              buttons.current[i] = el;
            }}
            variant="ghost"
            className="week-button relative h-12 min-w-0 flex-col gap-0 rounded-md px-1 text-muted-foreground"
            aria-label={`Show tasks for ${day}`}
            aria-pressed={day === selected}
            aria-current={day === current ? 'date' : undefined}
            onClick={() => onSelect(day)}
            onKeyDown={(e) => {
              const offset =
                e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
              if (!offset) return;
              e.preventDefault();
              onSelect(addDays(day, offset));
              requestAnimationFrame(() =>
                buttons.current[(i + offset + 7) % 7]?.focus(),
              );
            }}
          >
            <span className="text-[13px] font-medium">
              {new Intl.DateTimeFormat('en', {
                weekday: 'short',
                timeZone: 'UTC',
              }).format(new Date(day + 'T12:00:00Z'))}
            </span>
            <span className="text-sm font-bold tabular-nums">
              {Number(day.slice(-2))}
            </span>
            <span
              className={`absolute top-1.5 right-1.5 size-1 rounded-full ${tasks.some((t) => t.plannedDate === day) ? 'bg-signal' : 'bg-transparent'}`}
              aria-hidden="true"
            />
          </Button>
        ))}
      </fieldset>
    </section>
  );
}
