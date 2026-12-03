import { useState, type ReactNode } from 'react';
import {
  calendarDate,
  calendarDayKey,
  dayKey,
  shiftDay,
} from '@myactivity/shared/domain/dates';
import { undatedListOptions } from '@/src/features/workspace/task-lists';
import type { UndatedTaskList } from '@myactivity/shared/domain/task-lists';
import { CalendarDays, Check, Star, X } from './ui/icons';
import { Button } from './ui/button';
import { Calendar } from './ui/calendar';
import { PopoverContent } from './ui/popover';
import { cn } from '@/src/lib/utils';

export function DatePickerPopoverContent({
  className,
  ...props
}: React.ComponentProps<typeof PopoverContent>) {
  return (
    <PopoverContent
      side="bottom"
      align="end"
      sideOffset={8}
      collisionPadding={12}
      sticky="always"
      updatePositionStrategy="always"
      className={cn(
        'flex max-h-[min(calc(100dvh-24px),var(--radix-popover-content-available-height))] w-[280px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-xl p-0 motion-reduce:animate-none',
        className,
      )}
      {...props}
    />
  );
}

export function DatePickerContent({
  value,
  onChange,
  onClose,
  title = <h2 className="text-sm font-semibold">When</h2>,
  disabled = false,
  noDateList = 'inbox',
  children,
}: {
  value: string | undefined;
  onChange: (date: string) => void;
  onClose: () => void;
  title?: ReactNode;
  disabled?: boolean;
  noDateList?: UndatedTaskList | null;
  children?: ReactNode;
}) {
  const today = dayKey();
  const {
    icon: NoDateIcon,
    tone,
    label: noDateLabel,
  } = noDateList
    ? undatedListOptions[noDateList]
    : { icon: X, tone: 'text-muted-foreground', label: 'Clear date' };
  const [month, setMonth] = useState(() => calendarDate(value || today));
  const shortcuts = [
    { label: 'Today', date: today, icon: Star },
    { label: 'Tomorrow', date: shiftDay(today, 1), icon: CalendarDays },
  ];

  function chooseDate(date: string) {
    if (date) setMonth(calendarDate(date));
    onChange(date);
  }

  return (
    <>
      <header className="relative flex h-10 shrink-0 items-center justify-center px-10">
        {title}
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="absolute right-2 rounded-lg text-muted-foreground"
          aria-label="Close date picker"
          disabled={disabled}
          onClick={onClose}
        >
          <X aria-hidden="true" className="size-4" />
        </Button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-1.5 pb-1.5">
        <fieldset disabled={disabled} aria-busy={disabled} className="min-w-0">
          <legend className="sr-only">Choose a date</legend>
          <div className="space-y-0.5">
            {shortcuts.map(({ label, date, icon: Icon }) => (
              <Button
                key={label}
                type="button"
                variant="ghost"
                className="h-8 w-full justify-start gap-2.5 rounded-md px-2.5 font-normal max-mobile:h-10"
                aria-pressed={value === date}
                aria-label={label}
                onClick={() => chooseDate(date)}
              >
                <Icon
                  aria-hidden="true"
                  className={`size-4 ${date === today ? 'fill-current text-(--task-list-today-icon)' : 'text-muted-foreground'}`}
                />
                <span className="flex-1 text-left">{label}</span>
                <Check
                  aria-hidden="true"
                  className={`size-4 ${value === date ? '' : 'invisible'}`}
                />
              </Button>
            ))}
          </div>
          <Calendar
            mode="single"
            required
            showOutsideDays={false}
            selected={value ? calendarDate(value) : undefined}
            month={month}
            onMonthChange={setMonth}
            onSelect={(date) => date && chooseDate(calendarDayKey(date))}
            today={calendarDate(today)}
            disabled={disabled}
            className="px-1 pb-1.5 pt-2"
          />
          <div className="border-t border-border pt-1.5">
            <Button
              type="button"
              variant="ghost"
              className="h-8 w-full justify-start gap-2.5 rounded-md px-2.5 font-normal max-mobile:h-10"
              aria-pressed={value === ''}
              aria-label={noDateLabel}
              onClick={() => chooseDate('')}
            >
              <NoDateIcon aria-hidden="true" className={`size-4 ${tone}`} />
              <span className="flex-1 text-left">{noDateLabel}</span>
              <Check
                aria-hidden="true"
                className={`size-4 ${value === '' ? '' : 'invisible'}`}
              />
            </Button>
          </div>
        </fieldset>
      </div>
      {children}
    </>
  );
}
