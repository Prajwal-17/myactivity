import { formatDisplayTime } from '@/src/lib/display-time';
import { cn } from '@/src/lib/utils';
import { HOUR_HEIGHT } from './time-grid';

/** Width shared by the day and week grids, their headers, and the all-day
 *  row labels so the time axis never drifts between views. */
export const TIME_GUTTER_CLASS = 'w-14';

/** Hour labels sit on the hour lines. They never wrap: "10:00 AM" must read
 *  on one line like every other hour. */
export function TimeGutter({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        TIME_GUTTER_CLASS,
        'relative z-10 shrink-0 bg-background',
        className,
      )}
    >
      {Array.from({ length: 24 }, (_, hour) => (
        <span
          key={hour}
          className="absolute right-1 -translate-y-1/2 whitespace-nowrap text-[11px] font-medium tabular-nums text-muted-foreground"
          style={{ top: hour * HOUR_HEIGHT }}
        >
          {hour ? formatDisplayTime(`${String(hour).padStart(2, '0')}:00`) : ''}
        </span>
      ))}
    </div>
  );
}
