'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AuthenticatedShell } from '../workspace/AuthenticatedShell';
import { Button } from '@/src/components/ui/button';
import { ChevronLeft, ChevronRight } from '@/src/components/ui/icons';
import { dayKey, dateLabel, shiftDay, weekStart } from '@/src/lib/dates';
import { calendarHref, calendarRoute, type CalendarRoute } from './routes';
import { MonthOverview } from './MonthOverview';
import { WeekSpread } from './WeekSpread';
import { ReviewSpread } from './ReviewSpread';
import { useJournalOwner } from './journal-queries';

function shiftMonth(month: string, amount: number) {
  const date = new Date(month + '-01T12:00:00Z');
  date.setUTCMonth(date.getUTCMonth() + amount);
  return date.toISOString().slice(0, 7);
}
function CalendarContent() {
  const router = useRouter();
  const query = useSearchParams();
  const route = calendarRoute(query);
  const owner = useJournalOwner();
  const start =
    route.view === 'month'
      ? route.month
      : route.view === 'week'
        ? route.week
        : route.start;
  const period =
    route.view === 'week'
      ? 'week'
      : route.view === 'month'
        ? 'month'
        : route.period;
  const month = start.slice(0, 7);
  const week = period === 'week' ? start : weekStart(month + '-01');
  function move(amount: number) {
    const next =
      period === 'week'
        ? shiftDay(start, amount * 7)
        : shiftMonth(start, amount);
    const destination: CalendarRoute =
      route.view === 'month'
        ? { view: 'month', month: next }
        : route.view === 'week'
          ? { view: 'week', week: next }
          : { view: 'review', period, start: next };
    router.push(calendarHref(destination));
  }
  return (
    <>
      <header className="mb-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-[26px] font-semibold tracking-tight max-[760px]:text-2xl">
            {route.view === 'review' && 'Review · '}
            {period === 'week'
              ? `${dateLabel(start)}–${dateLabel(shiftDay(start, 6))}`
              : new Intl.DateTimeFormat('en', {
                  month: 'long',
                  year: 'numeric',
                  timeZone: 'Asia/Kolkata',
                }).format(new Date(month + '-01T12:00:00Z'))}
          </h1>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Previous ${period}`}
              onClick={() => move(-1)}
            >
              <ChevronLeft size={18} />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                router.push(
                  calendarHref(
                    route.view === 'review'
                      ? {
                          view: 'review',
                          period,
                          start:
                            period === 'week'
                              ? weekStart(dayKey())
                              : dayKey().slice(0, 7),
                        }
                      : route.view === 'week'
                        ? { view: 'week', week: weekStart(dayKey()) }
                        : { view: 'month', month: dayKey().slice(0, 7) },
                  ),
                )
              }
            >
              Today
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Next ${period}`}
              onClick={() => move(1)}
            >
              <ChevronRight size={18} />
            </Button>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav
            className="flex rounded-md bg-secondary p-1"
            aria-label="Journal views"
          >
            {[
              {
                label: 'Month',
                destination: { view: 'month', month } as CalendarRoute,
              },
              {
                label: 'Week',
                destination: { view: 'week', week } as CalendarRoute,
              },
              {
                label: 'Review',
                destination: { view: 'review', period, start } as CalendarRoute,
              },
            ].map(({ label, destination }) => (
              <Button
                key={label}
                variant="ghost"
                size="sm"
                className={
                  route.view === destination.view
                    ? 'bg-background text-primary-text'
                    : 'text-muted-foreground'
                }
                asChild
              >
                <Link
                  href={calendarHref(destination)}
                  aria-current={
                    route.view === destination.view ? 'page' : undefined
                  }
                >
                  {label}
                </Link>
              </Button>
            ))}
          </nav>
          <Link
            href="/curiosity"
            className="text-sm text-muted-foreground underline-offset-4 hover:underline"
          >
            Curiosity
          </Link>
        </div>
        {route.view === 'review' && (
          <nav
            aria-label="Review periods"
            className="flex gap-3 text-xs text-muted-foreground"
          >
            <Link
              href={calendarHref({
                view: 'review',
                period: 'week',
                start: week,
              })}
            >
              Week review
            </Link>
            <Link
              href={calendarHref({
                view: 'review',
                period: 'month',
                start: month,
              })}
            >
              Month review
            </Link>
          </nav>
        )}
      </header>
      <div key={`${owner}:${route.view}:${start}:${period}`}>
        {route.view === 'month' ? (
          <MonthOverview month={route.month} />
        ) : route.view === 'week' ? (
          <WeekSpread start={route.week} />
        ) : (
          <ReviewSpread type={route.period} start={route.start} />
        )}
      </div>
    </>
  );
}
export function CalendarJournalPage() {
  return (
    <AuthenticatedShell>
      <CalendarContent />
    </AuthenticatedShell>
  );
}
