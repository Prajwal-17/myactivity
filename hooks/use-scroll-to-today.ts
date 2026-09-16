import { useEffect, useRef } from 'react';
import { dateKey, monday } from '@/lib/tasks';

/** Orient narrow screens once per week/visit, without interrupting subsequent edits. */
export function useScrollToToday(
  week: string,
  loading: boolean,
  editing: boolean,
) {
  const positionedWeek = useRef<string | null>(null);
  useEffect(() => {
    if (positionedWeek.current !== week) positionedWeek.current = null;
    if (loading || editing || week !== monday()) return;
    const stacked = window.matchMedia('(max-width: 900px)');
    let cancelled = false;
    let frame = 0;
    const position = async () => {
      if (!stacked.matches || positionedWeek.current === week) return;
      // Fonts can change the height of the days above today's section.
      await document.fonts.ready;
      if (cancelled) return;
      frame = requestAnimationFrame(() => {
        if (!stacked.matches || positionedWeek.current === week) return;
        const today = document.querySelector<HTMLElement>(
          `.task-section[data-date="${dateKey(new Date())}"]`,
        );
        if (!today) return;
        today.scrollIntoView({ block: 'start', behavior: 'instant' });
        positionedWeek.current = week;
      });
    };
    void position();
    stacked.addEventListener('change', position);
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      stacked.removeEventListener('change', position);
    };
  }, [week, loading, editing]);
}
