import { z } from 'zod';
import {
  dateObject,
  dayKey,
  shiftDay,
  weekStart,
  dateLabel,
} from '@/src/lib/dates';

export type AnchorKind = 'dates' | 'weeks';
export type PlanKind = 'work' | 'outcome';
export type PlanRange = { anchorKind: AnchorKind; start: string; end: string };
export type PlanningItem = {
  id: string;
  lineageId: string;
  originWeekStart: string;
  kind: PlanKind;
  title: string;
  notes: string;
  originalTitle: string;
  originalAnchorKind: AnchorKind | null;
  originalStart: string | null;
  originalEnd: string | null;
  intendedAnchorKind: AnchorKind | null;
  intendedStart: string | null;
  intendedEnd: string | null;
  wasPlanned: boolean;
  parentOutcomeId: string | null;
  position: number;
  disposition: 'open' | 'done' | 'rescheduled' | 'dropped';
  completedOn: string | null;
  completedAt: string | null;
  carriedFromId: string | null;
  carriedToId: string | null;
  sourceCuriosityId: string | null;
  sourceTaskId: string | null;
  sourceKey: string | null;
  revision: number;
  createdAt: string;
  updatedAt: string;
};
export type CuriosityItem = {
  id: string;
  question: string;
  notes: string;
  position: number;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  latestExploredWeek?: string | null;
};
export type PlanningMonth = {
  month: string;
  focus: string;
  originalFocus: string;
  revision: number;
};
export type ReviewSnapshot = {
  version: 1;
  periodType: 'week' | 'month';
  periodStart: string;
  periodEnd: string;
  items: PlanningItem[];
  focus: PlanningMonth | null;
  earlierNotes: { plan: string; review: string; updatedAt?: string } | null;
};
export type PlanningReview = {
  id: string;
  periodType: 'week' | 'month';
  periodStart: string;
  status: 'draft' | 'closed';
  revision: number;
  snapshot: ReviewSnapshot;
  progressed: string;
  didNot: string;
  change: string;
  savedAt: string;
};

export function validDate(value: string) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    value >= '0100-01-01' &&
    value <= '9998-12-31' &&
    dayKey(dateObject(value)) === value
  );
}
export const dateSchema = z.string().refine(validDate, 'Choose a real date.');
export const monthSchema = z
  .string()
  .regex(/^\d{4}-\d{2}$/)
  .refine((value) => validDate(value + '-01'));
export const idSchema = z.string().regex(/^[a-zA-Z0-9_.~:-]{1,100}$/);
const titleSchema = z.string().trim().min(1).max(300);
const revisionSchema = z.number().int().positive();
const operationFields = { operationId: idSchema };
export const rangeSchema = z
  .object({
    anchorKind: z.enum(['dates', 'weeks']),
    start: dateSchema,
    end: dateSchema,
  })
  .refine((r) => r.start <= r.end, 'End must follow start.')
  .refine(
    (r) =>
      r.anchorKind === 'dates' ||
      (weekStart(r.start) === r.start &&
        shiftDay(weekStart(r.end), 6) === r.end),
    'Weeks run Monday through Sunday.',
  );
export const createPlanSchema = rangeSchema
  .safeExtend({
    ...operationFields,
    title: titleSchema,
    notes: z.string().max(10000).default(''),
    kind: z.enum(['work', 'outcome']),
    parentOutcomeId: idSchema.nullable().optional(),
  })
  .strict();
export const patchPlanSchema = z
  .object({
    ...operationFields,
    expectedRevision: revisionSchema,
    title: titleSchema.optional(),
    notes: z.string().max(10000).optional(),
    position: z.number().optional(),
    parentOutcomeId: idSchema.nullable().optional(),
  })
  .strict();
export const movePlanSchema = rangeSchema
  .safeExtend({
    ...operationFields,
    expectedRevision: revisionSchema,
    action: z.enum(['move', 'resize', 'change-anchor']),
    supporting: z
      .array(
        z.object({ id: idSchema, expectedRevision: revisionSchema }).strict(),
      )
      .max(100)
      .default([]),
  })
  .strict();
export const resolvePlanSchema = z
  .object({
    ...operationFields,
    expectedRevision: revisionSchema,
    action: z.enum(['done', 'drop', 'reopen']),
    completedOn: dateSchema.optional(),
  })
  .strict();
export const accomplishmentSchema = z
  .object({
    ...operationFields,
    title: titleSchema.optional(),
    notes: z.string().max(10000).default(''),
    completedOn: dateSchema.optional(),
    sourceTaskId: idSchema.optional(),
    parentOutcomeId: idSchema.nullable().optional(),
  })
  .strict()
  .refine(
    (d) => !!(d.title || d.sourceTaskId),
    'Write an accomplishment or select a task.',
  );
export const focusSchema = z
  .object({
    ...operationFields,
    focus: z.string().trim().max(1000),
    expectedRevision: z.number().int().nonnegative(),
  })
  .strict();
export const curiositySchema = z
  .object({
    ...operationFields,
    question: titleSchema,
    notes: z.string().max(10000).default(''),
  })
  .strict();
export const curiosityPatchSchema = z
  .object({
    ...operationFields,
    question: titleSchema.optional(),
    notes: z.string().max(10000).optional(),
    archived: z.boolean().optional(),
  })
  .strict();
export const exploreSchema = z
  .object({
    ...operationFields,
    weekStart: dateSchema.refine((value) => weekStart(value) === value),
  })
  .strict();
export const reviewSchema = z
  .object({
    ...operationFields,
    periodType: z.enum(['week', 'month']),
    periodStart: dateSchema,
    expectedRevision: z.number().int().nonnegative(),
    status: z.enum(['draft', 'closed']),
    progressed: z.string().max(10000),
    didNot: z.string().max(10000),
    change: z.string().max(10000),
  })
  .strict()
  .refine(
    (d) =>
      d.periodType === 'week'
        ? weekStart(d.periodStart) === d.periodStart
        : d.periodStart.endsWith('-01'),
    'Choose the start of a week or month.',
  );

export function normalizeRange(
  a: string,
  b: string,
  anchorKind: AnchorKind = 'dates',
): PlanRange {
  const [start, end] = a <= b ? [a, b] : [b, a];
  return anchorKind === 'weeks'
    ? { anchorKind, start: weekStart(start), end: shiftDay(weekStart(end), 6) }
    : { anchorKind, start, end };
}
export function dayDistance(a: string, b: string) {
  return Math.round(
    (dateObject(b).getTime() - dateObject(a).getTime()) / 86400000,
  );
}
export function shiftRange(range: PlanRange, offset: number): PlanRange {
  return {
    ...range,
    start: shiftDay(range.start, offset),
    end: shiftDay(range.end, offset),
  };
}
export function overlaps(
  start: string | null,
  end: string | null,
  a: string,
  b: string,
) {
  return !!start && !!end && start <= b && end >= a;
}
export function monthEnd(month: string) {
  const date = dateObject(month + '-01');
  date.setUTCMonth(date.getUTCMonth() + 1, 0);
  return dayKey(date);
}
export function monthWindow(month: string) {
  return {
    start: weekStart(month + '-01'),
    end: shiftDay(weekStart(monthEnd(month)), 6),
  };
}
export function rangeOf(
  item: PlanningItem,
  original = false,
): PlanRange | null {
  const anchorKind = original
    ? item.originalAnchorKind
    : item.intendedAnchorKind;
  const start = original ? item.originalStart : item.intendedStart;
  const end = original ? item.originalEnd : item.intendedEnd;
  return anchorKind && start && end ? { anchorKind, start, end } : null;
}
export function rangeLabel(range: PlanRange | null) {
  if (!range) return 'Outside the plan';
  if (range.anchorKind === 'weeks')
    return range.end === shiftDay(range.start, 6)
      ? 'Week of ' + dateLabel(range.start)
      : 'Weeks of ' +
          dateLabel(range.start) +
          ' – ' +
          dateLabel(weekStart(range.end));
  return range.start === range.end
    ? dateLabel(range.start)
    : dateLabel(range.start) + ' – ' + dateLabel(range.end);
}
export type Segment = {
  item: PlanningItem;
  start: string;
  end: string;
  lane: number;
  continuesBefore: boolean;
  continuesAfter: boolean;
  primary: boolean;
};
export function rowSegments(
  items: PlanningItem[],
  rowStart: string,
  windowStart: string,
  done = false,
): Segment[] {
  const rowEnd = shiftDay(rowStart, 6);
  const segments = items
    .flatMap((item) => {
      const start = done ? item.completedOn : item.intendedStart;
      const end = done ? item.completedOn : item.intendedEnd;
      if (!overlaps(start, end, rowStart, rowEnd) || !start || !end) return [];
      return [
        {
          item,
          start: start < rowStart ? rowStart : start,
          end: end > rowEnd ? rowEnd : end,
          lane: 0,
          continuesBefore: start < rowStart,
          continuesAfter: end > rowEnd,
          primary:
            rowStart === weekStart(start < windowStart ? windowStart : start),
        },
      ];
    })
    .sort(
      (a, b) =>
        a.start.localeCompare(b.start) ||
        b.end.localeCompare(a.end) ||
        a.item.position - b.item.position ||
        a.item.id.localeCompare(b.item.id),
    );
  const lanes: string[] = [];
  for (const segment of segments) {
    let lane = lanes.findIndex((end) => end < segment.start);
    if (lane < 0) lane = lanes.length;
    segment.lane = lane;
    lanes[lane] = segment.end;
  }
  return segments;
}
