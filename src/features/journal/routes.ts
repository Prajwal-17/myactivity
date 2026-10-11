import { dayKey, weekStart } from '@/src/lib/dates';
import { isJournalMonth, isJournalWeek } from './dates';
export type CalendarRoute =
  | { view: 'month'; month: string }
  | { view: 'week'; week: string }
  | { view: 'review'; period: 'week' | 'month'; start: string };
export function calendarRoute(
  query: Pick<URLSearchParams, 'get'>,
  today = dayKey(),
): CalendarRoute {
  if (query.get('view') === 'week')
    return {
      view: 'week',
      week: isJournalWeek(query.get('week') ?? '')
        ? query.get('week')!
        : weekStart(today),
    };
  if (query.get('view') === 'review') {
    const period = query.get('period') === 'month' ? 'month' : 'week';
    const raw = query.get('start') ?? '';
    return {
      view: 'review',
      period,
      start: (period === 'week' ? isJournalWeek(raw) : isJournalMonth(raw))
        ? raw
        : period === 'week'
          ? weekStart(today)
          : today.slice(0, 7),
    };
  }
  const raw = query.get('month') ?? '';
  return {
    view: 'month',
    month: isJournalMonth(raw) ? raw : today.slice(0, 7),
  };
}
export function calendarHref(route: CalendarRoute) {
  if (route.view === 'month') return '/calendar?month=' + route.month;
  if (route.view === 'week')
    return '/calendar?week=' + route.week + '&view=week';
  return `/calendar?period=${route.period}&start=${route.start}&view=review`;
}
