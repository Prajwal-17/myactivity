import { useState } from 'react';
import { CalendarDays, Star, X } from '@/src/components/ui/icons';
import {
  calendarDate,
  calendarDayKey,
  dayKey,
  taskDateLabel,
} from '@myactivity/shared/domain/dates';
import { cn } from '@/src/lib/utils';
import { Button } from './ui/button';
import { Calendar } from './ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';

export function DatePicker({
  value,
  onChange,
  className,
}: {
  value: string;
  onChange: (date: string) => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const today = dayKey();
  const isToday = value === today;
  const label = isToday ? 'Today' : value ? taskDateLabel(value, today) : '';

  function select(date: string) {
    onChange(date);
    setOpen(false);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip>
        <PopoverTrigger asChild>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="plain"
              aria-label="Task date"
              aria-description={label || undefined}
              className={cn('h-9 justify-start gap-1.5 text-sm', className)}
            >
              {isToday ? (
                <Star className="size-4 fill-current text-(--ui-today-icon)" />
              ) : (
                <CalendarDays className="size-4 text-(--ui-week-icon)" />
              )}
              {label && <span className="truncate">{label}</span>}
            </Button>
          </TooltipTrigger>
        </PopoverTrigger>
        <TooltipContent>{value ? 'Change date' : 'Set date'}</TooltipContent>
      </Tooltip>
      <PopoverContent
        side="bottom"
        align="start"
        sideOffset={7}
        collisionPadding={12}
        sticky="always"
        className="max-h-[var(--radix-popover-content-available-height)] w-[min(310px,calc(100vw-24px))] overflow-y-auto overscroll-contain p-0"
        aria-label="Choose date"
      >
        <div className="p-2">
          <h2 className="px-2 pb-1 pt-0.5 text-sm font-semibold">Schedule</h2>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 w-full justify-start gap-2 px-2 text-sm font-normal"
            aria-pressed={isToday}
            onClick={() => select(today)}
          >
            <Star className="size-4 fill-current text-(--ui-today-icon)" />{' '}
            Today
          </Button>
        </div>
        <div className="border-t border-border">
          <Calendar
            mode="single"
            required
            selected={value ? calendarDate(value) : undefined}
            defaultMonth={calendarDate(value || today)}
            onSelect={(date) => {
              if (date) select(calendarDayKey(date));
            }}
            className="mx-auto max-[340px]:[--cell-size:--spacing(7)]"
            startMonth={new Date(1970, 0, 1, 12)}
            endMonth={
              new Date(
                Math.max(
                  Number(today.slice(0, 4)) + 50,
                  Number(value.slice(0, 4)),
                ),
                11,
                1,
                12,
              )
            }
          />
        </div>
        {value && (
          <div className="border-t border-border p-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 w-full justify-start gap-2 px-2 text-sm font-normal text-muted-foreground"
              onClick={() => select('')}
            >
              <X className="size-4" /> Clear date
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
