import { APP_TIME_ZONE } from '@myactivity/shared/domain/dates';

const shortDate = new Intl.DateTimeFormat('en-GB', {
  timeZone: APP_TIME_ZONE,
  day: 'numeric',
  month: 'short',
});

const fullTimestamp = new Intl.DateTimeFormat('en-IN', {
  timeZone: APP_TIME_ZONE,
  dateStyle: 'long',
  timeStyle: 'short',
});

export function TaskCompletionDate({ completedAt }: { completedAt: number }) {
  const date = new Date(completedAt);
  const label = `Completed ${fullTimestamp.format(date)}`;
  return (
    <time
      dateTime={date.toISOString()}
      aria-label={label}
      title={label}
      className="shrink-0 whitespace-nowrap text-xs font-semibold tabular-nums text-project-blue"
    >
      {shortDate.format(date)}
    </time>
  );
}
