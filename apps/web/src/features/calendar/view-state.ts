import {
  dayKey,
  shiftDay,
  shiftMonth,
  weekStart,
} from '@myactivity/shared/domain/dates';
import { z } from 'zod';

/** The calendar's URL contract (plans/02 §2): one route, zod-validated params.
 *  `view` defaults to week; `date` defaults to today. Anything else in the
 *  query string falls back to the defaults too — a bad link still opens the
 *  calendar. */
export const calendarViews = ['day', 'week', 'month', 'agenda'] as const;
export type CalendarView = (typeof calendarViews)[number];

const dayKeySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(value + 'T12:00:00Z');
    return (
      Number.isFinite(date.getTime()) &&
      date.toISOString().slice(0, 10) === value
    );
  });

const calendarViewSchema = z.enum(calendarViews);

export type CalendarSearch = {
  view: CalendarView;
  date: string;
};

/** Each param recovers independently: a bad `date` keeps a valid `view` and
 *  vice versa, so any link lands on a working calendar. */
export function parseCalendarSearch(search: unknown): CalendarSearch {
  const record =
    typeof search === 'object' && search !== null
      ? (search as Record<string, unknown>)
      : {};
  const view = calendarViewSchema.safeParse(record.view);
  const date = dayKeySchema.safeParse(record.date);
  return {
    view: view.success ? view.data : 'week',
    date: date.success ? date.data : dayKey(),
  };
}

export function calendarUrl(view: CalendarView, date?: string): string {
  const params = new URLSearchParams({ view });
  if (date) params.set('date', date);
  return '/calendar?' + params.toString();
}

/** Prev/next period stepping per view (plans/02 §1: toolbar chevrons + J/K). */
export function stepCalendarDate(
  view: CalendarView,
  date: string,
  direction: 1 | -1,
): string {
  if (view === 'day') return shiftDay(date, direction);
  if (view === 'week') return shiftDay(weekStart(date), direction * 7);
  if (view === 'month') return shiftMonth(date, direction);
  return shiftDay(date, direction * 30);
}
