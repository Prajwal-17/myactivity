import { useState } from 'react';
import { Inbox, Layers, Star } from '@/src/components/ui/icons';
import { dateLabel, dayKey } from '@myactivity/shared/domain/dates';
import { Button } from './ui/button';
import { Popover, PopoverTrigger } from './ui/popover';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';
import {
  DatePickerContent,
  DatePickerPopoverContent,
} from './DatePickerContent';

export function DatePicker({
  value,
  onChange,
  className,
  noDateLabel = 'Inbox',
}: {
  value: string;
  onChange: (date: string) => void;
  className?: string;
  noDateLabel?: 'Inbox' | 'Anytime';
}) {
  const [open, setOpen] = useState(false);
  const today = dayKey();
  const isToday = value === today;
  const label = isToday ? 'Today' : value ? dateLabel(value) : noDateLabel;
  const NoDateIcon = noDateLabel === 'Inbox' ? Inbox : Layers;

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
              size="sm"
              aria-label="Task date"
              aria-description={label || undefined}
              className={className}
            >
              {value ? (
                <time
                  dateTime={value}
                  className="inline-flex min-w-0 items-center gap-1.5"
                >
                  {isToday && (
                    <Star
                      aria-hidden="true"
                      className="size-3.5 shrink-0 fill-current text-(--task-list-today-icon)"
                    />
                  )}
                  <span>{label}</span>
                </time>
              ) : (
                <>
                  <NoDateIcon aria-hidden="true" className="size-3.5" />
                  <span>{label}</span>
                </>
              )}
            </Button>
          </TooltipTrigger>
        </PopoverTrigger>
        <TooltipContent>{value ? 'Change date' : 'Set date'}</TooltipContent>
      </Tooltip>
      <DatePickerPopoverContent
        align={value ? 'start' : 'end'}
        aria-label="Choose date"
      >
        <DatePickerContent
          value={value}
          onChange={select}
          onClose={() => setOpen(false)}
          noDateLabel={noDateLabel}
        />
      </DatePickerPopoverContent>
    </Popover>
  );
}
