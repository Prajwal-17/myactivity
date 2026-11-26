import { APP_TIME_ZONE, dateObject } from '@myactivity/shared/domain/dates';

/** The Any.do "My Day" moment (plans/02 §1.3, plans/03 §2.1): greeting with a
 *  primary-tinted period plus a hairline date card, shown only when the Day
 *  view shows today. Static — it scrolls away above the grid. */

function greetingPart(hour: number) {
  if (hour < 5) return 'Good evening';
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function TodayHeader({ date }: { date: string }) {
  const now = new Date();
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: APP_TIME_ZONE,
      hour: '2-digit',
      hourCycle: 'h23',
    }).format(now),
  );
  const weekday = dateObject(date).toLocaleDateString('en-US', {
    weekday: 'long',
    timeZone: APP_TIME_ZONE,
  });
  const month = dateObject(date).toLocaleDateString('en-US', {
    month: 'short',
    timeZone: APP_TIME_ZONE,
  });
  const dayNumber = Number(date.slice(-2));
  return (
    <div
      data-today-header
      className="flex flex-wrap items-center gap-x-5 gap-y-3 px-4 pb-4 pt-2 max-[760px]:px-3 max-[760px]:pb-3"
    >
      <h2 className="text-[24px] font-semibold leading-tight tracking-[-0.4px] text-foreground">
        {greetingPart(hour)}
        <span className="text-primary">.</span>
      </h2>
      <div
        data-date-card
        className="flex items-baseline gap-2 rounded-xl [border:1px_solid_var(--border)] px-3.5 py-2"
        aria-label={`Today is ${weekday}, ${month} ${dayNumber}`}
      >
        <span className="text-[11px] font-medium uppercase tracking-[0.6px] text-muted-foreground">
          {weekday}
        </span>
        <span className="text-[34px] font-semibold leading-none tabular-nums text-foreground">
          {dayNumber}
        </span>
        <span className="text-[12px] text-muted-foreground">{month}</span>
      </div>
    </div>
  );
}
