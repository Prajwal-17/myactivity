import { z } from 'zod';
import type {
  curiosityItems,
  journalDayNotes,
  journalOutcomes,
  journalRecords,
  journalMonths,
} from '@/db/schema';
import type { WeeklyNote } from '@/src/types';
import {
  dateInWeek,
  isJournalDate,
  isJournalMonth,
  isJournalWeek,
} from './dates';

export const JOURNAL_LIMITS = {
  intentions: 50,
  originals: 100,
  title: 300,
  body: 10000,
} as const;
export const journalIdSchema = z
  .string()
  .regex(/^[a-zA-Z0-9_.~:-]{1,100}$/)
  .refine(
    (id) => !['__proto__', 'constructor', 'prototype'].includes(id),
    'Choose a valid journal ID.',
  );
export const journalDateSchema = z
  .string()
  .refine(isJournalDate, 'Choose a real calendar date.');
export const journalWeekSchema = z
  .string()
  .refine(isJournalWeek, 'Choose a valid Monday.');
export const journalMonthSchema = z
  .string()
  .refine(isJournalMonth, 'Choose a valid month.');
const revision = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const title = z.string().trim().min(1).max(JOURNAL_LIMITS.title);
const body = z.string().max(JOURNAL_LIMITS.body);
const position = z.number().min(-1e9).max(1e9);
const operation = { operationId: journalIdSchema };
const expected = { ...operation, expectedRevision: revision };

export const originalIntentionSchema = z
  .object({
    id: journalIdSchema,
    title,
    position,
    capturedAt: z.iso.datetime(),
    addedLater: z.boolean(),
  })
  .strict();
export const originalIntentionsSchema = z
  .record(journalIdSchema, originalIntentionSchema)
  .refine(
    (entries) => Object.keys(entries).length <= JOURNAL_LIMITS.originals,
    'Too many original intentions.',
  )
  .refine(
    (entries) =>
      Object.entries(entries).every(([id, entry]) => id === entry.id),
    'Original IDs must match.',
  );
export type OriginalIntention = z.infer<typeof originalIntentionSchema>;
export type OriginalIntentions = z.infer<typeof originalIntentionsSchema>;

export const intentionsWriteSchema = z
  .object({
    ...expected,
    setIntentions: z.boolean(),
    outcomes: z
      .array(
        z
          .object({
            id: journalIdSchema,
            expectedRevision: revision,
            title,
            note: body.default(''),
            position,
          })
          .strict(),
      )
      .max(JOURNAL_LIMITS.intentions),
  })
  .strict()
  .refine(
    (data) =>
      new Set(data.outcomes.map((item) => item.id)).size ===
      data.outcomes.length,
    'Intention IDs must be unique.',
  );

export const dayNoteCreateSchema = z
  .object({
    ...operation,
    id: journalIdSchema,
    weekStart: journalWeekSchema,
    title,
    date: journalDateSchema,
    body: body.default(''),
    outcomeId: journalIdSchema.nullable().default(null),
    position: position.default(0),
  })
  .strict()
  .refine(
    (data) => dateInWeek(data.date, data.weekStart),
    'The date must be in this week.',
  );
export const dayNotePatchSchema = z
  .object({
    ...expected,
    title: title.optional(),
    date: journalDateSchema.optional(),
    body: body.optional(),
    outcomeId: journalIdSchema.nullable().optional(),
    position: position.optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 2, 'Choose a field to update.');

const recordFields = {
  title,
  actualDate: journalDateSchema,
  detail: body,
  kind: z.enum(['progress', 'accomplishment']),
  outcomeId: journalIdSchema.nullable(),
  dayNoteId: journalIdSchema.nullable(),
};
export const recordCreateSchema = z
  .object({
    ...operation,
    id: journalIdSchema,
    ...recordFields,
    detail: body.default(''),
    outcomeId: journalIdSchema.nullable().default(null),
    dayNoteId: journalIdSchema.nullable().default(null),
  })
  .strict();
export const recordPatchSchema = z
  .object({
    ...expected,
    ...z.object(recordFields).partial().shape,
    withdrawn: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 2, 'Choose a field to update.');
export const achievementSchema = z
  .object({
    ...expected,
    actualDate: journalDateSchema,
    title,
    detail: body.default(''),
    dayNoteId: journalIdSchema.nullable().default(null),
  })
  .strict();

const targetNote = z
  .object({
    id: journalIdSchema,
    expectedRevision: revision,
    date: journalDateSchema,
  })
  .strict();
export const outcomeResolveSchema = z.discriminatedUnion('action', [
  z
    .object({
      ...expected,
      action: z.literal('carry'),
      targetWeek: journalWeekSchema,
      notes: z.array(targetNote).max(100).default([]),
    })
    .strict()
    .refine(
      (data) =>
        data.notes.every((note) => dateInWeek(note.date, data.targetWeek)),
      'Carried dates must be in the target week.',
    )
    .refine(
      (data) =>
        new Set(data.notes.map((note) => note.id)).size === data.notes.length,
      'Note IDs must be unique.',
    ),
  z.object({ ...expected, action: z.enum(['drop', 'reopen']) }).strict(),
]);
export const dayNoteResolveSchema = z.discriminatedUnion('action', [
  z
    .object({
      ...expected,
      action: z.literal('carry'),
      targetDate: journalDateSchema,
    })
    .strict(),
  z.object({ ...expected, action: z.enum(['drop', 'reopen']) }).strict(),
]);
export const monthPatchSchema = z
  .object({
    ...expected,
    focus: z.string().trim().max(300).optional(),
    note: body.optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 2, 'Choose a field to update.');

export type IntentionsWrite = z.infer<typeof intentionsWriteSchema>;
export type DayNoteCreate = z.infer<typeof dayNoteCreateSchema>;
export type DayNotePatch = z.infer<typeof dayNotePatchSchema>;
export type RecordCreate = z.infer<typeof recordCreateSchema>;
export type RecordPatch = z.infer<typeof recordPatchSchema>;
export type AchievementWrite = z.infer<typeof achievementSchema>;
export type OutcomeResolve = z.infer<typeof outcomeResolveSchema>;
export type DayNoteResolve = z.infer<typeof dayNoteResolveSchema>;
export type MonthPatch = z.infer<typeof monthPatchSchema>;

export const curiosityCreateSchema = z
  .object({
    ...operation,
    id: journalIdSchema,
    question: title,
    note: body.default(''),
    position: position.default(0),
  })
  .strict();
export const curiosityPatchSchema = z
  .object({
    ...expected,
    question: title.optional(),
    note: body.optional(),
    archived: z.boolean().optional(),
    position: position.optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 2, 'Choose a field to update.');
export const curiosityUseSchema = z
  .object({ ...expected, targetWeek: journalWeekSchema })
  .strict();
export const importTasksSchema = z
  .object({
    ...operation,
    taskIds: z.array(journalIdSchema).min(1).max(100),
    outcomeId: journalIdSchema.nullable().default(null),
    dayNoteId: journalIdSchema.nullable().default(null),
  })
  .strict()
  .refine(
    (data) => new Set(data.taskIds).size === data.taskIds.length,
    'Select each task once.',
  );
export const reviewWriteSchema = z
  .object({
    ...expected,
    periodType: z.enum(['week', 'month']),
    periodStart: z.string(),
    status: z.enum(['draft', 'closed']),
    revise: z.boolean().default(false),
    progressed: body.default(''),
    didNot: body.default(''),
    change: body.default(''),
  })
  .strict()
  .refine(
    (data) =>
      data.periodType === 'week'
        ? isJournalWeek(data.periodStart)
        : isJournalMonth(data.periodStart),
    'Choose a valid review period.',
  );

export type CuriosityItem = Omit<
  typeof curiosityItems.$inferSelect,
  'userId'
> & { lastWeek: string | null };
export type JournalReviewSnapshot = {
  version: 1;
  periodType: 'week' | 'month';
  periodStart: string;
  focus: JournalMonth | null;
  originals: OriginalIntentions;
  outcomes: JournalOutcome[];
  dayNotes: JournalDayNote[];
  records: JournalRecord[];
  draftIds: string[];
  relatedWeeks: Record<string, string>;
  earlierNotes: { plan: string; review: string } | null;
  weekReflections: {
    weekStart: string;
    revision: number;
    progressed: string;
    didNot: string;
    change: string;
  }[];
};
export type JournalReview = {
  id: string;
  periodType: 'week' | 'month';
  periodStart: string;
  status: 'draft' | 'closed';
  revision: number;
  snapshot: JournalReviewSnapshot;
  progressed: string;
  didNot: string;
  change: string;
  savedAt: string;
};
const snapshotEntry = z
  .object({ id: journalIdSchema, title, revision })
  .loose();
export const reviewSnapshotSchema = z
  .object({
    version: z.literal(1),
    periodType: z.enum(['week', 'month']),
    periodStart: z.string(),
    focus: z
      .object({
        month: journalMonthSchema,
        focus: z.string().max(300),
        originalFocus: z.string().max(300).nullable(),
      })
      .loose()
      .nullable(),
    originals: z
      .record(journalIdSchema, originalIntentionSchema)
      .refine((entries) => Object.keys(entries).length <= 500),
    outcomes: z
      .array(
        snapshotEntry.extend({
          weekStart: journalWeekSchema,
          state: z.enum(['intended', 'achieved', 'carried', 'dropped']),
        }),
      )
      .max(500),
    dayNotes: z
      .array(
        snapshotEntry.extend({
          originalTitle: title,
          originalDate: journalDateSchema,
          date: journalDateSchema,
          weekStart: journalWeekSchema,
          state: z.enum(['open', 'fulfilled', 'carried', 'dropped']),
        }),
      )
      .max(3000),
    records: z
      .array(
        snapshotEntry.extend({
          actualDate: journalDateSchema,
          kind: z.enum(['progress', 'accomplishment', 'achievement']),
          withdrawnAt: z.string().nullable(),
        }),
      )
      .max(10000),
    draftIds: z.array(journalIdSchema).max(500),
    relatedWeeks: z
      .record(journalIdSchema, journalWeekSchema)
      .refine((entries) => Object.keys(entries).length <= 7000),
    earlierNotes: z.object({ plan: body, review: body }).nullable(),
    weekReflections: z
      .array(
        z.object({
          weekStart: journalWeekSchema,
          revision,
          progressed: body,
          didNot: body,
          change: body,
        }),
      )
      .max(6),
  })
  .strict();

export type JournalOutcome = Omit<
  typeof journalOutcomes.$inferSelect,
  'userId'
>;
export type JournalDayNote = Omit<
  typeof journalDayNotes.$inferSelect,
  'userId'
>;
export type JournalRecord = Omit<typeof journalRecords.$inferSelect, 'userId'>;
export type JournalMonth = Omit<typeof journalMonths.$inferSelect, 'userId'>;
export type JournalWeek = {
  weekStart: string;
  intentionsSetAt: string | null;
  originals: OriginalIntentions;
  revision: number;
};
export type JournalWeekData = {
  week: JournalWeek;
  outcomes: JournalOutcome[];
  dayNotes: JournalDayNote[];
  records: JournalRecord[];
  earlierNotes: WeeklyNote;
  relatedWeeks: Record<string, string>;
  reviews: Pick<JournalReview, 'id' | 'status' | 'revision' | 'savedAt'>[];
};

export function captureOriginals(
  originals: OriginalIntentions,
  outcomes: Pick<JournalOutcome, 'id' | 'title' | 'position'>[],
  now: string,
  addedLater: boolean,
) {
  const next = { ...originals };
  for (const outcome of outcomes) {
    if (!Object.hasOwn(next, outcome.id))
      next[outcome.id] = {
        id: outcome.id,
        title: outcome.title,
        position: outcome.position,
        capturedAt: now,
        addedLater,
      };
  }
  return originalIntentionsSchema.parse(next);
}
