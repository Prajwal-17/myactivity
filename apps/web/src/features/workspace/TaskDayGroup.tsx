import { useDroppable } from '@dnd-kit/core';
import { useId, type ReactNode } from 'react';
import { APP_TIME_ZONE, dateObject } from '@myactivity/shared/domain/dates';

const dayNumber = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  timeZone: APP_TIME_ZONE,
});
const dateLabel = new Intl.DateTimeFormat(undefined, {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  timeZone: APP_TIME_ZONE,
});

export function TaskDayGroup({
  label,
  date,
  droppable,
  children,
}: {
  label: string;
  date?: string;
  droppable: boolean;
  children: ReactNode;
}) {
  const id = useId();
  const { setNodeRef, isOver } = useDroppable({
    id: date ? `day-group:${date}` : id,
    data: { kind: 'date', date },
    disabled: !droppable || !date,
  });
  const calendarDay = date ? dateObject(date) : null;
  return (
    <section
      ref={setNodeRef}
      data-date={date}
      aria-labelledby={id}
      className={`min-w-0 rounded-lg transition-colors duration-feedback data-[date]:[--task-row-inset:0px] ${isOver ? 'bg-primary-soft/55' : ''}`}
    >
      {calendarDay ? (
        <>
          <h2 id={id} className="mb-1.5">
            <time
              dateTime={date}
              className="grid min-h-9 auto-rows-[1cap] grid-cols-[max-content_minmax(0,1fr)] content-center gap-x-1.5 text-[26px]"
            >
              <span className="sr-only">
                {label}, {dateLabel.format(calendarDay)}
              </span>
              <span
                aria-hidden="true"
                className="self-center leading-none font-semibold tracking-tight text-foreground tabular-nums [text-box:trim-both_cap_alphabetic]"
              >
                {dayNumber.format(calendarDay)}
              </span>
              <span
                aria-hidden="true"
                className="flex flex-col justify-between"
              >
                <span className="border-t border-border" />
                <span className="text-sm leading-none font-semibold text-muted-foreground [text-box:trim-both_cap_alphabetic]">
                  {label}
                </span>
              </span>
            </time>
          </h2>
          {children}
        </>
      ) : (
        <>
          <h2
            id={id}
            className="mb-1 border-b border-border/65 px-2.5 pb-1.5 text-sm font-semibold leading-5"
          >
            {label}
          </h2>
          {children}
        </>
      )}
    </section>
  );
}
