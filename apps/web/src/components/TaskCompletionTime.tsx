import {
  APP_TIME_ZONE,
  compactCompletionTime,
} from '@myactivity/shared/domain/dates';

const accessibleFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: APP_TIME_ZONE,
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

export function TaskCompletionTime({ completedAt }: { completedAt: number }) {
  const date = new Date(completedAt);

  return (
    <time
      dateTime={date.toISOString()}
      aria-label={`Completed ${accessibleFormatter.format(date)}`}
      className="task-completion-time ml-2 whitespace-nowrap text-[12px] tracking-normal font-normal tabular-nums text-muted-foreground [text-decoration:none]"
    >
      {compactCompletionTime(completedAt)}
    </time>
  );
}
