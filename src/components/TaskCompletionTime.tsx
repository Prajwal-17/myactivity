import { APP_TIME_ZONE } from '@/src/lib/dates';

const formatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: APP_TIME_ZONE,
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

const accessibleFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: APP_TIME_ZONE,
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

function compactCompletionTime(date: Date) {
  const parts = Object.fromEntries(
    formatter
      .formatToParts(date)
      .filter((part) => part.type !== 'literal')
      .map((part) => [part.type, part.value]),
  );
  return `${Number(parts.day)}/${Number(parts.month)} ${Number(parts.hour)}:${parts.minute} ${parts.dayPeriod.toLowerCase()}`;
}

export function TaskCompletionTime({ completedAt }: { completedAt: number }) {
  const date = new Date(completedAt);

  return (
    <time
      dateTime={date.toISOString()}
      aria-label={`Completed ${accessibleFormatter.format(date)}`}
      className="task-completion-time ml-2 whitespace-nowrap text-[12px] tracking-normal font-normal tabular-nums text-muted-foreground [text-decoration:none]"
    >
      {compactCompletionTime(date)}
    </time>
  );
}
