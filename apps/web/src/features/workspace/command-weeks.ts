import {
  dateLabel,
  dateObject,
  dayKey,
  shiftDay,
  weekNumber,
  weekStart,
} from '@myactivity/shared/domain/dates';

export function isoWeekYear(date: string) {
  return Number(shiftDay(weekStart(date), 3).slice(0, 4));
}

export function isoWeekDate(year: number, week: number) {
  if (
    !Number.isInteger(year) ||
    year < 1000 ||
    year > 9999 ||
    !Number.isInteger(week) ||
    week < 1 ||
    week > 53
  )
    return null;
  const date = shiftDay(weekStart(`${year}-01-04`), (week - 1) * 7);
  return weekNumber(date) === week && isoWeekYear(date) === year ? date : null;
}

export function commandWeeks(query: string, today = dayKey()) {
  const text = query.trim().toLowerCase();
  // A bare number uses the current ISO year. An explicit year is also accepted.
  const match = /^(?:w(?:eek)?\s*)?(\d{1,2})(?:\s+(\d{4}))?$/.exec(text);
  const yearFirst = /^(\d{4})[-\s]+w(?:eek)?\s*(\d{1,2})$/.exec(text);
  const year = yearFirst
    ? Number(yearFirst[1])
    : match?.[2]
      ? Number(match[2])
      : isoWeekYear(today);
  const number = yearFirst
    ? Number(yearFirst[2])
    : match
      ? Number(match[1])
      : null;
  const browse = /^(?:weeks?|w)(?:\s+(\d{4}))?$/.exec(text);
  if (number === null && !browse) return [];
  const browseYear = browse?.[1] ? Number(browse[1]) : year;
  const weeks =
    number === null
      ? Array.from({ length: 53 }, (_, index) => index + 1)
      : [number];
  return weeks.flatMap((week) => {
    const date = isoWeekDate(browseYear, week);
    return date
      ? [
          {
            date,
            label: `Week ${week}`,
            detail: `${dateLabel(date)} – ${dateLabel(shiftDay(date, 6))}, ${dateObject(shiftDay(date, 3)).getUTCFullYear()}`,
          },
        ]
      : [];
  });
}
