import { dayKey, shiftDay, weekStart } from '@/src/lib/dates';

export function isJournalDate(value: string) {
  if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T12:00:00Z');
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

export function isJournalWeek(value: string) {
  return (
    isJournalDate(value) &&
    weekStart(value) === value &&
    isJournalDate(shiftDay(value, 6))
  );
}

export function isJournalMonth(value: string) {
  return /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(value);
}

export function dateInWeek(date: string, start: string) {
  return (
    isJournalDate(date) && isJournalWeek(start) && weekStart(date) === start
  );
}

export function monthBounds(month: string) {
  if (!isJournalMonth(month)) throw new Error('Choose a valid month.');
  const first = month + '-01';
  const date = new Date(first + 'T12:00:00Z');
  date.setUTCMonth(date.getUTCMonth() + 1, 0);
  return { first, last: dayKey(date) };
}

export function monthGrid(month: string) {
  const { first, last } = monthBounds(month);
  const start = weekStart(first);
  const end = shiftDay(weekStart(last), 6);
  const days: string[] = [];
  for (let date = start; date <= end; date = shiftDay(date, 1)) days.push(date);
  return {
    start,
    end,
    days,
    weeks: days.filter((_, index) => index % 7 === 0),
  };
}

// The Monday owns an undated intention; original and actual dates own the
// other two rollups. Current scheduling never rewrites monthly history.
export const outcomeMonth = (outcome: { weekStart: string }) =>
  outcome.weekStart.slice(0, 7);
export const noteMonth = (note: { originalDate: string }) =>
  note.originalDate.slice(0, 7);
export const recordMonth = (record: { actualDate: string }) =>
  record.actualDate.slice(0, 7);

export function monthlyRollup<
  O extends { weekStart: string },
  N extends { originalDate: string; date: string },
  R extends { actualDate: string; withdrawnAt: string | null },
>(month: string, data: { outcomes: O[]; dayNotes: N[]; records: R[] }) {
  return {
    outcomes: data.outcomes.filter((item) => outcomeMonth(item) === month),
    dayNotes: data.dayNotes
      .filter((item) => noteMonth(item) === month)
      .map((item) => ({
        ...item,
        movedTo: item.date !== item.originalDate ? item.date : null,
      })),
    records: data.records.filter(
      (item) => recordMonth(item) === month && !item.withdrawnAt,
    ),
  };
}
