import { useEffect, useState } from 'react';
import {
  dayKey,
  scheduledInstant,
  shiftDay,
} from '@myactivity/shared/domain/dates';

export function usePlannerDay() {
  const [today, setToday] = useState(dayKey);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => {
      clearTimeout(timer);
      const current = dayKey();
      setToday(current);
      const midnight = scheduledInstant(shiftDay(current, 1));
      timer = setTimeout(
        refresh,
        Math.max(250, midnight.getTime() - Date.now()),
      );
    };
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  return today;
}
