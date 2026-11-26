import {
  calendarDate,
  calendarDayKey,
  dayKey as todayKey,
} from '@myactivity/shared/domain/dates';
import { ChevronLeftIcon, ChevronRightIcon } from '@/src/components/ui/icons';
import { DayPicker, type DayButtonProps } from 'react-day-picker';
import { cn } from '@/src/lib/utils';
import { useMemo } from 'react';

/** Sidebar mini-month (plans/02 §1.2, plans/03 §5): react-day-picker restyled —
 *  no borders, 28px cells, today filled with the accent, selected ring, and
 *  project-hued dots under days that have tasks. Month chevrons only move the
 *  mini-month; the main view stays put (GCal behavior). */

export type MiniMonthDots = ReadonlyMap<string, string[]>;

function DayCell({
  day,
  modifiers,
  dots,
  ...props
}: DayButtonProps & { dots: MiniMonthDots }) {
  const key = calendarDayKey(day.date);
  const hues = dots.get(key) ?? [];
  const selected = modifiers.selected;
  const today = key === todayKey();
  return (
    <button
      type="button"
      {...props}
      className={cn(
        'flex size-7 flex-col items-center justify-center gap-0.5 rounded-full text-[12px] leading-none hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring',
        today && !selected && 'bg-primary text-primary-foreground',
        selected &&
          !today &&
          'ring-1 ring-inset ring-primary text-foreground',
        selected && today && 'bg-primary text-primary-foreground ring-2 ring-primary/50',
      )}
    >
      <span aria-hidden="true">{day.date.getDate()}</span>
      {hues.length > 0 && (
        <span className="flex h-1 items-center gap-0.5" aria-hidden="true">
          {hues.slice(0, 3).map((hue, index) => (
            <span
              key={index}
              className={cn('size-1 rounded-full', hue)}
            />
          ))}
        </span>
      )}
    </button>
  );
}

export function MiniMonth({
  month,
  onMonthChange,
  selectedDate,
  onSelect,
  dots,
}: {
  month: string;
  onMonthChange: (month: string) => void;
  selectedDate: string;
  onSelect: (date: string) => void;
  dots: MiniMonthDots;
}) {
  const monthDate = useMemo(() => calendarDate(month), [month]);
  return (
    <DayPicker
      mode="single"
      month={monthDate}
      onMonthChange={(date) => onMonthChange(calendarDayKey(date))}
      selected={calendarDate(selectedDate)}
      onSelect={(date) => date && onSelect(calendarDayKey(date))}
      showOutsideDays={false}
      fixedWeeks
      weekStartsOn={1}
      classNames={{
        root: 'w-full px-1 text-foreground',
        months: 'relative flex flex-col',
        month: 'flex w-full flex-col',
        nav: 'absolute inset-x-0 top-0 flex items-center justify-between',
        button_previous:
          'grid size-7 place-items-center rounded-full text-muted-foreground hover:bg-secondary',
        button_next:
          'grid size-7 place-items-center rounded-full text-muted-foreground hover:bg-secondary',
        month_caption:
          'flex h-7 items-center justify-center text-[12px] font-medium',
        weekdays: 'flex',
        weekday:
          'flex-1 pb-1 text-center text-[10px] font-medium uppercase text-muted-foreground',
        week: 'flex',
        day: 'flex-1 grid place-items-center p-0',
        outside: 'invisible',
        hidden: 'invisible',
      }}
      components={{
        DayButton: (props) => <DayCell {...props} dots={dots} />,
        Chevron: ({ className, orientation }) =>
          orientation === 'left' ? (
            <ChevronLeftIcon className={cn('size-3.5', className)} />
          ) : (
            <ChevronRightIcon className={cn('size-3.5', className)} />
          ),
      }}
    />
  );
}
