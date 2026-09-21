'use client';
import { useState } from 'react';
import { Clock3 } from 'lucide-react';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { dateKey } from '@/lib/tasks';

export function SnoozeMenu({
  title,
  onSnooze,
  onLater,
}: {
  title: string;
  onSnooze: (until: string) => void;
  onLater: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState(false);
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const snooze = (date: Date) => {
    if (!Number.isFinite(date.getTime()) || date.getTime() <= Date.now()) {
      setError('Choose a time in the future.');
      return;
    }
    onSnooze(date.toISOString());
    setOpen(false);
  };
  const tomorrow = () => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(9, 0, 0, 0);
    return d;
  };
  return (
    <Popover
      open={open}
      onOpenChange={(value) => {
        setOpen(value);
        setCustom(false);
        setError('');
      }}
    >
      <PopoverTrigger
        className="week-task-action"
        aria-label={`Snooze ${title}`}
        title="Snooze or put in Later"
      >
        <Clock3 size={16} />
      </PopoverTrigger>
      <PopoverContent align="end" className="snooze-menu">
        {custom ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              snooze(new Date(value));
            }}
          >
            <label htmlFor="snooze-time">Bring back at</label>
            <input
              id="snooze-time"
              type="datetime-local"
              required
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
            {error && <p role="alert">{error}</p>}
            <button type="submit">Snooze</button>
          </form>
        ) : (
          <>
            <button onClick={() => snooze(new Date(Date.now() + 3600000))}>
              In 1 hour
            </button>
            <button onClick={() => snooze(tomorrow())}>
              Tomorrow <small>9:00 AM</small>
            </button>
            <button
              onClick={() => {
                const d = tomorrow();
                d.setDate(d.getDate() + 1);
                snooze(d);
              }}
            >
              In 2 days <small>9:00 AM</small>
            </button>
            <button
              onClick={() => {
                const d = tomorrow();
                setValue(`${dateKey(d)}T09:00`);
                setCustom(true);
              }}
            >
              Choose a time…
            </button>
            <button
              className="snooze-later"
              onClick={() => {
                onLater();
                setOpen(false);
              }}
            >
              Later <small>No return time</small>
            </button>
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}
