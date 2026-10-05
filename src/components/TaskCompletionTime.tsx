import { APP_TIME_ZONE } from '@/src/lib/dates';
import { Check, ChevronDown } from '@/src/components/ui/icons';
import { useId, useState } from 'react';
import { Button } from './ui/button';

const formatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: APP_TIME_ZONE,
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
  timeZoneName: 'short',
});

export function TaskCompletionTime({
  completedAt,
  title,
}: {
  completedAt: number;
  title: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  const date = new Date(completedAt);

  return (
    <div
      data-no-drag
      data-expanded={expanded}
      className="task-completion flex flex-wrap items-center gap-x-1.5 text-[12px] leading-5 text-muted-foreground"
    >
      <span className="task-completion-label items-center gap-1.5">
        <Check className="size-3 text-[var(--success)]" aria-hidden="true" />
        Completed
      </span>
      <Button
        type="button"
        variant="ghost"
        className="task-completion-toggle relative h-8 gap-1.5 rounded-sm p-0 text-[12px] font-normal text-muted-foreground hover:bg-transparent dark:hover:bg-transparent hover:text-foreground"
        aria-label={`Completion time for ${title}`}
        aria-expanded={expanded}
        aria-controls={id}
        onClick={() => setExpanded((value) => !value)}
      >
        <Check className="size-3 text-[var(--success)]" aria-hidden="true" />
        Completed
        <ChevronDown
          className={`size-2.5 ${expanded ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </Button>
      <time
        id={id}
        dateTime={date.toISOString()}
        className="task-completion-time"
      >
        {formatter.format(date)}
      </time>
    </div>
  );
}
