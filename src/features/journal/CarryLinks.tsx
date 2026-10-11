import Link from 'next/link';
import { dateLabel } from '@/src/lib/dates';
import { calendarHref } from './routes';

export function CarryLinks({
  item,
  weeks,
}: {
  item: { sourceId: string | null; successorId: string | null };
  weeks: Record<string, string>;
}) {
  return (
    <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground">
      {(['sourceId', 'successorId'] as const).map((key) => {
        const id = item[key];
        const start = id && weeks[id];
        return start ? (
          <Link
            key={key}
            href={calendarHref({ view: 'week', week: start })}
            className="underline underline-offset-4"
          >
            {key === 'sourceId' ? 'Carried from' : 'Carried to'} week of{' '}
            {dateLabel(start)}
          </Link>
        ) : null;
      })}
    </div>
  );
}
