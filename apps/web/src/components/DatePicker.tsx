import { useState } from 'react';
import {
  CalendarBlank,
  CalendarCheck,
  CalendarDays,
  ChevronDown,
  X,
} from '@/src/components/ui/icons';
import {
  APP_TIME_ZONE,
  calendarDate,
  calendarDayKey,
  dateObject,
  dayKey,
  dateLabel,
  shiftDay,
  weekStart,
} from '@myactivity/shared/domain/dates';
import { cn } from '@/src/lib/utils';
import { Button } from './ui/button';
import { Calendar } from './ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
export function DatePicker({
  value,
  onChange,
  label = 'Task date',
  id,
  disabled = false,
  displayValue,
  heading = false,
  clearable = true,
  shortcuts = true,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  id?: string;
  disabled?: boolean;
  displayValue?: string;
  heading?: boolean;
  clearable?: boolean;
  shortcuts?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          disabled={disabled}
          type="button"
          variant={heading ? 'ghost' : 'outline'}
          aria-label={label}
          className={cn(
            heading
              ? 'h-8 gap-2 px-0 text-sm font-medium hover:bg-transparent'
              : 'h-9 justify-start gap-2 text-xs',
            className,
          )}
        >
          {!heading && <CalendarDays className="size-3.5" />}
          {value
            ? (displayValue ??
              (heading
                ? dateObject(value).toLocaleDateString(undefined, {
                    month: 'long',
                    year: 'numeric',
                    timeZone: APP_TIME_ZONE,
                  })
                : dateLabel(value)))
            : 'Set date'}
          {heading && (
            <ChevronDown className="size-3.5 text-muted-foreground" />
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="start"
        sideOffset={8}
        collisionPadding={12}
        sticky="always"
        className="max-h-[var(--radix-popover-content-available-height)] w-[min(300px,calc(100vw-24px))] overflow-y-auto overscroll-contain p-0"
        aria-label="Choose date"
      >
        {shortcuts && (
          <div
            className={`grid ${clearable ? 'grid-cols-4' : 'grid-cols-3'} gap-1 border-b border-border p-2`}
          >
            {[
              { label: 'Today', date: dayKey(), icon: CalendarCheck },
              {
                label: 'Tmrw',
                date: shiftDay(dayKey(), 1),
                icon: CalendarDays,
              },
              {
                label: 'Week',
                date: shiftDay(weekStart(dayKey()), 6),
                icon: CalendarBlank,
              },
              ...(clearable ? [{ label: 'None', date: '', icon: X }] : []),
            ].map((shortcut) => (
              <Button
                key={shortcut.label}
                type="button"
                disabled={disabled}
                variant="ghost"
                size="sm"
                className="h-9 min-w-0 flex-col justify-center gap-0.5 px-1 text-[10px] font-normal text-muted-foreground hover:text-foreground"
                onClick={() => {
                  onChange(shortcut.date);
                  setOpen(false);
                }}
              >
                <shortcut.icon className="size-3.5" />
                {shortcut.label}
              </Button>
            ))}
          </div>
        )}
        <Calendar
          mode="single"
          required={!clearable}
          disabled={disabled}
          selected={value ? calendarDate(value) : undefined}
          defaultMonth={value ? calendarDate(value) : undefined}
          onSelect={(date: Date | undefined) => {
            if (date) {
              onChange(calendarDayKey(date));
              setOpen(false);
            }
          }}
          captionLayout="dropdown"
          className="mx-auto max-[340px]:[--cell-size:--spacing(7)]"
          startMonth={new Date(1970, 0, 1, 12)}
          endMonth={
            new Date(
              Math.max(
                Number(dayKey().slice(0, 4)) + 50,
                value ? Number(value.slice(0, 4)) : 0,
              ),
              11,
              1,
              12,
            )
          }
        />
      </PopoverContent>
    </Popover>
  );
}
