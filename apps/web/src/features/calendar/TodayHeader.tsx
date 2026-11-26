import { APP_TIME_ZONE } from '@myactivity/shared/domain/dates';

/** Greeting shown when the day view is on today. */

function greetingPart(hour: number) {
  if (hour < 5) return 'Good evening';
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function TodayHeader() {
  const now = new Date();
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: APP_TIME_ZONE,
      hour: '2-digit',
      hourCycle: 'h23',
    }).format(now),
  );
  return (
    <div
      data-today-header
      className="flex flex-wrap items-center gap-x-5 gap-y-3 px-4 pb-4 pt-2 max-[760px]:px-3 max-[760px]:pb-3"
    >
      <h2 className="text-[24px] font-semibold leading-tight tracking-[-0.4px] text-foreground">
        {greetingPart(hour)}
        <span className="text-primary">.</span>
      </h2>
    </div>
  );
}
