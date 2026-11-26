import { CalendarDays, ListChecks } from '@/src/components/ui/icons';

/* Phase 5 view slots (plans/05 Phase 5): the month and agenda views still
 * render quiet canvas-plane placeholders until their grids land. Day and
 * Week are live since Phase 4. */

const slotCopy: Record<
  'month' | 'agenda',
  { title: string; body: string; icon: typeof CalendarDays }
> = {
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
  view: 'month' | 'agenda';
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
