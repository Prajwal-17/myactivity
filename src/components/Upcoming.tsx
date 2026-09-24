import { dateObject, dayKey, shiftDay } from '@/src/lib/dates';
import type { Task } from '@/src/types';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from './ui/button';
import { DatePicker } from './DatePicker';
export function Upcoming({
  selected,
  onSelect,
  tasks,
}: {
  selected: string;
  onSelect: (date: string) => void;
  tasks: Task[];
}) {
  const start = shiftDay(selected, -dateObject(selected).getDay());
  return (
    <section className="upcoming-calendar mt-4" aria-label="Upcoming schedule">
      <div className="flex h-7 items-center justify-between gap-2">
        <DatePicker
          value={selected}
          onChange={onSelect}
          label="Jump to date"
          heading
          clearable={false}
        />
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs text-muted-foreground"
            onClick={() => onSelect(dayKey())}
          >
            Today
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-7"
            aria-label="Previous week"
            onClick={() => onSelect(shiftDay(selected, -7))}
          >
            <ChevronLeft className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-7"
            aria-label="Next week"
            onClick={() => onSelect(shiftDay(selected, 7))}
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>
      </div>
      <div className="week-strip mt-2 grid grid-cols-7 gap-1 border-b border-border pb-2">
        {Array.from({ length: 7 }, (_, i) => shiftDay(start, i)).map((key) => (
          <Button
            variant="ghost"
            key={key}
            className="week-day h-12 flex-col gap-0 rounded-md p-0 text-muted-foreground hover:bg-accent/50"
            aria-label={dateObject(key).toLocaleDateString(undefined, {
              dateStyle: 'full',
            })}
            aria-pressed={key === selected}
            onClick={() => onSelect(key)}
          >
            <span className="text-[10px] font-normal">
              {dateObject(key).toLocaleDateString(undefined, {
                weekday: 'short',
              })}
            </span>
            <span
              className={`grid size-6 place-items-center rounded-full text-xs font-medium ${key === selected ? 'bg-primary text-primary-foreground' : key === dayKey() ? 'text-[var(--primary-text)]' : 'text-foreground'}`}
            >
              {dateObject(key).getDate()}
            </span>
            <span
              className={`size-0.5 rounded-full ${tasks.some((t) => !t.done && t.date === key) ? 'bg-[var(--primary-text)]' : 'bg-transparent'}`}
            />
          </Button>
        ))}
      </div>
    </section>
  );
}
