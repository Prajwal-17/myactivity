'use client';
import { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { addDays, weekStart } from '@/lib/core/dates';
import { visibleTasks } from '@/lib/core/views';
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
  const tasks = visibleTasks(snapshot, 'calendar', current, start, days[6]);
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
  const date = new Date(selected + 'T12:00:00Z');
  return (
    <section className="week-strip" aria-label="Choose a day">
      <div className="week-strip-heading">
        <h2>
          {new Intl.DateTimeFormat('en', {
            month: 'long',
            year: 'numeric',
            timeZone: 'UTC',
          }).format(date)}
        </h2>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Previous week"
          onClick={() => onSelect(addDays(selected, -7))}
        >
          <ChevronLeft />
        </Button>
        <Button variant="ghost" onClick={() => onSelect(current)}>
          Today
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Next week"
          onClick={() => onSelect(addDays(selected, 7))}
        >
          <ChevronRight />
        </Button>
      </div>
      <fieldset className="week-strip-days" aria-label="Days of the week">
        {days.map((day, i) => (
          <Button
            key={day}
            ref={(el) => {
              buttons.current[i] = el;
            }}
            variant="ghost"
            className="week-strip-day"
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
            <span className="week-strip-weekday">
              {new Intl.DateTimeFormat('en', {
                weekday: 'short',
                timeZone: 'UTC',
              }).format(new Date(day + 'T12:00:00Z'))}
            </span>
            <span className="week-strip-number">{Number(day.slice(-2))}</span>
            <span
              className={`week-strip-dot ${tasks.some((t) => t.plannedDate === day) ? 'has-tasks' : ''}`}
              aria-hidden="true"
            />
          </Button>
        ))}
      </fieldset>
    </section>
  );
}
