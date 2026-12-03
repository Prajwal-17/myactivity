import { useState } from 'react';
import { CalendarDays, Star } from '@/src/components/ui/icons';
import { undatedListOptions } from '@/src/features/workspace/task-lists';
import type { UndatedTaskList } from '@myactivity/shared/domain/task-lists';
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
  noDateList = 'inbox',
}: {
  value: string;
  onChange: (date: string) => void;
  className?: string;
  noDateList?: UndatedTaskList | null;
}) {
  const [open, setOpen] = useState(false);
  const today = dayKey();
  const isToday = value === today;
  const {
    icon: NoDateIcon,
    tone,
    label: noDateLabel,
  } = noDateList
    ? undatedListOptions[noDateList]
    : { icon: CalendarDays, tone: 'text-muted-foreground', label: 'Set date' };
  const label = isToday ? 'Today' : value ? dateLabel(value) : noDateLabel;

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
                  <NoDateIcon
                    aria-hidden="true"
                    className={`size-3.5 ${tone}`}
                  />
                  {noDateList && <span>{label}</span>}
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
          noDateList={noDateList}
        />
      </DatePickerPopoverContent>
    </Popover>
  );
}
