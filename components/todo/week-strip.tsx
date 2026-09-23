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
      className="shrink-0 border-b border-border px-2 py-1.5"
      aria-label="Choose a day"
    >
      <fieldset
        className="m-0 grid min-w-0 grid-cols-7 gap-0 border-0 p-0"
        aria-label="Days of the week"
      >
        {days.map((day, i) => (
          <Button
            key={day}
            ref={(el) => {
              buttons.current[i] = el;
            }}
            variant="ghost"
            className="h-[62px] min-w-0 flex-col gap-1 rounded-md px-0 py-1 aria-pressed:[&_[data-date-number]]:bg-primary aria-pressed:[&_[data-date-number]]:text-primary-foreground [&[aria-current=date]_[data-date-number]]:text-primary [&[aria-current=date]_[data-date-number]]:ring-1 [&[aria-current=date]_[data-date-number]]:ring-primary"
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
            <span className="text-[10px] text-muted-foreground">
              {new Intl.DateTimeFormat('en', {
                weekday: 'short',
                timeZone: 'UTC',
              }).format(new Date(day + 'T12:00:00Z'))}
            </span>
            <span
              data-date-number
              className="grid size-7 place-items-center rounded-full text-xs font-medium"
            >
              {Number(day.slice(-2))}
            </span>
            <span
              className={`size-1 rounded-full ${tasks.some((t) => t.plannedDate === day) ? 'bg-primary' : 'bg-transparent'}`}
              aria-hidden="true"
            />
          </Button>
        ))}
      </fieldset>
    </section>
  );
}
