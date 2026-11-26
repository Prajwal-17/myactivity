import {
  CalendarBlank,
  CalendarCheck,
  CalendarDays,
  ListChecks,
} from '@/src/components/ui/icons';
import type { CalendarView } from './view-state';

/* Phase 2 shell slots (plans/05 Phase 2): the calendar route renders one
 * placeholder per view so the shell, URLs and navigation are real before the
 * grids land in Phases 4–5. Each slot is a quiet canvas-plane panel — text
 * plus one action, no art. */

const slotCopy: Record<
  CalendarView,
  { title: string; body: string; icon: typeof CalendarDays }
> = {
  day: {
    title: 'Day grid',
    body: 'The time grid for a single day arrives in Phase 4. Tasks keep their dates and times until then.',
    icon: CalendarCheck,
  },
  week: {
    title: 'Next 7 days',
    body: 'Week card columns arrive in Phase 4, replacing the old week list.',
    icon: CalendarBlank,
  },
  month: {
    title: 'Month grid',
    body: 'The month grid with completable chips arrives in Phase 5.',
    icon: CalendarDays,
  },
  agenda: {
    title: 'All tasks',
    body: 'The grouped agenda of everything ahead arrives in Phase 5.',
    icon: ListChecks,
  },
};

export function CalendarViewPlaceholder({
  view,
  date,
}: {
  view: CalendarView;
  date: string;
}) {
  const { title, body, icon: Icon } = slotCopy[view];
  return (
    <section
      className="flex min-h-[320px] flex-1 flex-col items-center justify-center gap-2 rounded-xl [border:1px_solid_var(--border)] px-6 py-16 text-center"
      aria-label={`${title} view`}
      data-calendar-view={view}
      data-calendar-date={date}
    >
      <Icon className="size-6 text-muted-foreground" aria-hidden="true" />
      <h2 className="text-[15px] font-medium text-foreground">{title}</h2>
      <p className="max-w-[42ch] text-[13px] leading-5 text-muted-foreground">
        {body}
      </p>
    </section>
  );
}
