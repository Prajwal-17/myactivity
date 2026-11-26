import { z } from 'zod';
import {
  APP_TIME_ZONE,
  dateObject,
  dayKey,
  timeKey,
  formatTime,
} from './dates';
import { instantReadSchema, instantSchema } from './types';

export const WRITING_MAX_LENGTH = 10000;
export const writingDateSchema = z.iso.date();
export const writingTimeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
export const writingContentSchema = z
  .string()
  .trim()
  .min(1)
  .max(WRITING_MAX_LENGTH);
const writingFieldsSchema = z
  .object({
    id: z.string().regex(/^[a-zA-Z0-9_.~:-]{1,100}$/),
    content: writingContentSchema,
    createdAt: instantSchema,
    date: writingDateSchema.optional(),
    time: writingTimeSchema.optional(),
  })
  .strict();
const withDate = <
  T extends { createdAt: string; date?: string; time?: string },
>(
  entry: T,
) => ({
  ...entry,
  date: entry.date ?? dayKey(new Date(entry.createdAt)),
  time: entry.time ?? timeKey(new Date(entry.createdAt)),
});
export const writingCreateSchema = writingFieldsSchema.transform(withDate);
export const writingPatchSchema = z
  .object({
    content: writingContentSchema.optional(),
    date: writingDateSchema.optional(),
    time: writingTimeSchema.optional(),
  })
  .strict()
  .refine(
    (value) =>
      value.content !== undefined ||
      value.date !== undefined ||
      value.time !== undefined,
  );
export const writingEntrySchema = writingFieldsSchema
  .extend({
    // The entry resource is a read schema; like task resources, historical
    // rows normalize to the canonical instant instead of breaking the load.
    createdAt: instantReadSchema,
    updatedAt: instantReadSchema,
  })
  .transform(withDate);
export type WritingEntry = z.infer<typeof writingEntrySchema>;

export function sortWriting(entries: WritingEntry[]) {
  return [...entries].sort(
    (a, b) =>
      b.date.localeCompare(a.date) ||
      b.time.localeCompare(a.time) ||
      b.createdAt.localeCompare(a.createdAt) ||
      b.id.localeCompare(a.id),
  );
}

export function writingDate(value: string, time?: string) {
  const calendarDay = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const label = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    weekday: 'short',
    hour: calendarDay ? undefined : 'numeric',
    minute: calendarDay ? undefined : '2-digit',
    hour12: true,
    timeZone: APP_TIME_ZONE,
  }).format(calendarDay ? dateObject(value) : new Date(value));
  return time ? `${label}, ${formatTime(time)}` : label;
}

export function groupWriting(entries: WritingEntry[]) {
  const groups: { label: string; entries: WritingEntry[] }[] = [];
  const formatter = new Intl.DateTimeFormat('en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: APP_TIME_ZONE,
  });
  for (const entry of sortWriting(entries)) {
    const label = formatter.format(dateObject(entry.date));
    const last = groups.at(-1);
    if (last?.label === label) last.entries.push(entry);
    else groups.push({ label, entries: [entry] });
  }
  return groups;
}
