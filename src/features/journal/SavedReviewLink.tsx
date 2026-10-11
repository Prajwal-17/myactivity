import Link from 'next/link';
import { calendarHref } from './routes';
import type { JournalReview } from './domain';

export function SavedReviewLink({
  type,
  start,
  reviews,
}: {
  type: 'week' | 'month';
  start: string;
  reviews: Pick<JournalReview, 'revision' | 'status' | 'savedAt'>[];
}) {
  const latest = reviews[0];
  if (!latest) return null;
  return (
    <Link
      className="mb-5 block text-xs text-muted-foreground underline underline-offset-4"
      href={calendarHref({ view: 'review', period: type, start })}
    >
      Read saved {latest.status} review · Version {latest.revision}
    </Link>
  );
}
