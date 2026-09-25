import { useState } from 'react';
import { CalendarDays, ChevronDown } from 'lucide-react';
import {
  APP_TIME_ZONE,
  calendarDate,
  calendarDayKey,
  dateObject,
  dayKey,
  dateLabel,
} from '@/src/lib/dates';
import { Button } from './ui/button';
import { Calendar } from './ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
export function DatePicker({
  value,
  onChange,
  label = 'Task date',
  heading = false,
  clearable = true,
}: {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  heading?: boolean;
  clearable?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant={heading ? 'ghost' : 'outline'}
          aria-label={label}
          className={
            heading
              ? 'h-8 gap-2 px-0 text-sm font-medium hover:bg-transparent'
              : 'h-9 justify-start gap-2 text-xs'
          }
        >
          {!heading && <CalendarDays className="size-3.5" />}
          {value
            ? heading
              ? dateObject(value).toLocaleDateString(undefined, {
                  month: 'long',
                  year: 'numeric',
                  timeZone: APP_TIME_ZONE,
                })
              : dateLabel(value)
            : 'Set date'}
          {heading && (
            <ChevronDown className="size-3.5 text-muted-foreground" />
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-auto p-0"
        aria-label="Choose date"
      >
        <Calendar
          mode="single"
          selected={value ? calendarDate(value) : undefined}
          defaultMonth={value ? calendarDate(value) : undefined}
          onSelect={(date) => {
            if (date) {
              onChange(calendarDayKey(date));
              setOpen(false);
            }
          }}
          captionLayout="dropdown"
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
        {clearable && value && (
          <div className="border-t border-border p-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full text-xs"
              onClick={() => {
                onChange('');
                setOpen(false);
              }}
            >
              Remove date
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
