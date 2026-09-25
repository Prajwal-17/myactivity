import {
  CalendarBlank,
  CalendarCheck,
  CalendarDays,
  Clock,
  X,
} from '@/src/components/ui/icons';
import {
  calendarDate,
  calendarDayKey,
  dateLabel,
  dayKey,
  formatTime,
  shiftDay,
  weekStart,
} from '@/src/lib/dates';
import { useStore } from '@/src/store';
import type { Task } from '@/src/types';
import { useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Button } from './ui/button';
import { Calendar } from './ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { TimePicker } from './TimePicker';

export function TaskSchedule({
  task,
  children,
}: {
  task: Task;
  children: ReactNode;
}) {
  const updateTask = useStore((state) => state.updateTask);
  const busy = useStore((state) => state.busy);
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(task.date ?? '');
  const [time, setTime] = useState(task.time ?? '');

  const shortcuts = [
    { label: 'Today', value: dayKey(), icon: CalendarCheck },
    { label: 'Tmrw', value: shiftDay(dayKey(), 1), icon: CalendarDays },
    {
      label: 'Week',
      value: shiftDay(weekStart(dayKey()), 6),
      icon: CalendarBlank,
    },
    { label: 'None', value: '', icon: X },
  ];

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setDate(task.date ?? '');
          setTime(task.time ?? '');
        }
        setOpen(next);
      }}
    >
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="end"
        sideOffset={8}
        collisionPadding={12}
        sticky="always"
        className="flex max-h-[min(600px,var(--radix-popover-content-available-height))] w-[min(310px,calc(100vw-24px))] flex-col overflow-hidden p-0"
        aria-label={`Schedule ${task.title}`}
      >
        <div className="shrink-0 border-b border-border px-3 py-2.5">
          <p className="text-[13px] font-medium text-foreground">Schedule</p>
          <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
            {date ? dateLabel(date) : 'No date selected'}
            {date && time ? ` at ${formatTime(time)}` : ''}
          </p>
        </div>
        <div className="min-h-0 overflow-y-auto overscroll-contain">
          <div className="grid grid-cols-4 gap-1 border-b border-border p-2">
            {shortcuts.map((shortcut) => (
              <Button
                key={shortcut.label}
                type="button"
                variant="ghost"
                size="sm"
                className="h-9 min-w-0 flex-col justify-center gap-0.5 px-1 text-[10px] font-normal text-muted-foreground hover:text-foreground"
                onClick={() => {
                  setDate(shortcut.value);
                  if (!shortcut.value) setTime('');
                }}
              >
                <shortcut.icon className="size-3.5" />
                {shortcut.label}
              </Button>
            ))}
          </div>
          <Calendar
            mode="single"
            selected={date ? calendarDate(date) : undefined}
            defaultMonth={date ? calendarDate(date) : undefined}
            onSelect={(next) => next && setDate(calendarDayKey(next))}
            className="mx-auto max-[340px]:[--cell-size:--spacing(7)]"
          />
          <div className="flex min-w-0 items-center gap-2 border-t border-border px-3 py-2.5">
            <Clock className="size-4 text-muted-foreground" />
            <TimePicker value={time} onChange={setTime} disabled={!date} />
          </div>
        </div>
        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-border bg-card/50 px-3 py-2.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setOpen(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={busy}
            onClick={async () => {
              if (
                await updateTask(task.id, {
                  date: date || null,
                  time: date ? time || null : null,
                })
              ) {
                setOpen(false);
                toast.success(date ? 'Task rescheduled' : 'Task date removed');
              }
            }}
          >
            Save
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
