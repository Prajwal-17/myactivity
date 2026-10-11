import {
  and,
  asc,
  desc,
  eq,
  gte,
  inArray,
  isNotNull,
  isNull,
  lte,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import type { BatchItem } from 'drizzle-orm/batch';
import type { Database } from '@/db';
import {
  curiosityItems as curiosity,
  weeklyNotes,
  tasks,
  journalReviews as reviews,
  journalDayNotes as notes,
  journalMonths as months,
  journalOperations as operations,
  journalOutcomes as outcomes,
  journalRecords as records,
  journalWeeks as weeks,
} from '@/db/schema';
import { ApiError } from '@/src/app/api/_lib/http';
import { findWeeklyNote } from '@/src/app/api/_lib/resources';
import { dayKey, weekStart, shiftDay } from '@/src/lib/dates';
import { z } from 'zod';
import {
  achievementSchema,
  curiosityCreateSchema,
  curiosityPatchSchema,
  curiosityUseSchema,
  importTasksSchema,
  reviewWriteSchema,
  reviewSnapshotSchema,
  captureOriginals,
  dayNoteCreateSchema,
  dayNotePatchSchema,
  dayNoteResolveSchema,
  intentionsWriteSchema,
  journalIdSchema,
  journalMonthSchema,
  journalWeekSchema,
  JOURNAL_LIMITS,
  monthPatchSchema,
  originalIntentionsSchema,
  outcomeResolveSchema,
  recordCreateSchema,
  recordPatchSchema,
  type JournalDayNote,
  type JournalMonth,
  type CuriosityItem,
  type JournalReview,
  type JournalReviewSnapshot,
  type JournalOutcome,
  type JournalRecord,
  type JournalWeek,
  type JournalWeekData,
} from '../domain';
import { dateInWeek, monthBounds, monthGrid } from '../dates';

export function parseJournal<T>(schema: z.ZodType<T>, value: unknown): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success)
    throw new ApiError(
      400,
      parsed.error.issues[0]?.message ?? 'Invalid journal data.',
    );
  return parsed.data;
}

function publicRow<T extends { userId: string }>(row: T): Omit<T, 'userId'> {
  const { userId: _owner, ...data } = row;
  return data;
}

function requestJson(value: unknown): string {
  // Canonical keys allow a transport retry to change JSON property order.
  return JSON.stringify(value, (_, entry: unknown) => {
    if (entry && typeof entry === 'object' && !Array.isArray(entry))
      return Object.fromEntries(
        Object.entries(entry).sort(([a], [b]) => a.localeCompare(b)),
      );
    return entry;
  });
}

function checkRevision(actual: number, expected: number) {
  if (actual !== expected)
    throw new ApiError(
      409,
      'This entry changed. Reload it before saving again.',
    );
}

function errorMessages(error: unknown): string {
  if (!(error instanceof Error)) return '';
  return error.message + (error.cause ? '\n' + errorMessages(error.cause) : '');
}

export class JournalRepository {
  constructor(
    private db: Database,
    private owner: string,
  ) {}

  private async replay<T>(
    operationId: string,
    action: string,
    request: unknown,
  ): Promise<{ value: T } | null> {
    const operation = await this.db
      .select()
      .from(operations)
      .where(
        and(
          eq(operations.userId, this.owner),
          eq(operations.operationId, operationId),
        ),
      )
      .get();
    if (!operation) return null;
    if (
      operation.action !== action ||
      operation.requestJson !== requestJson(request)
    )
      throw new ApiError(
        409,
        'This operation ID was already used for a different save.',
      );
    return { value: JSON.parse(operation.resultJson) as T };
  }

  private async atomic<T>(
    operationId: string,
    action: string,
    request: unknown,
    result: T,
    guards: SQL[],
    writes: BatchItem<'sqlite'>[],
    now: string,
  ): Promise<T> {
    // D1 does not roll a batch back when a conditional UPDATE affects zero
    // rows. This NOT NULL assertion makes a failed precondition an error
    // inside the transaction, so none of its constituent writes can persist.
    // D1 limits each statement to 100 bound parameters. Split assertions
    // into additional guarded updates in the same batch, before any writes.
    const groups: SQL[][] = [[]];
    let parameters = 0;
    for (const condition of guards) {
      const count = this.db
        .select({ matches: condition })
        .from(operations)
        .toSQL().params.length;
      if (parameters + count > 80) {
        groups.push([]);
        parameters = 0;
      }
      groups[groups.length - 1].push(condition);
      parameters += count;
    }
    const resultJson = JSON.stringify(result);
    const guard = this.db.insert(operations).values({
      userId: this.owner,
      operationId,
      action,
      requestJson: requestJson(request),
      resultJson: sql`CASE WHEN ${and(...groups[0]) ?? sql`1`} THEN ${resultJson} ELSE NULL END`,
      createdAt: now,
    });
    try {
      const assertions = groups.slice(1).map((group) =>
        this.db
          .update(operations)
          .set({
            resultJson: sql`CASE WHEN ${and(...group)} THEN ${operations.resultJson} ELSE NULL END`,
          })
          .where(
            and(
              eq(operations.userId, this.owner),
              eq(operations.operationId, operationId),
            ),
          ),
      );
      await this.db.batch([guard, ...assertions, ...writes]);
    } catch (error) {
      // A competing identical retry may have committed while we were reading.
      const saved = await this.replay<T>(operationId, action, request);
      if (saved) return saved.value;
      if (/constraint failed|constraint_failed/i.test(errorMessages(error)))
        throw new ApiError(
          409,
          'This entry changed. Reload it before saving again.',
        );
      throw error;
    }
    return result;
  }

  private outcomeGuard(row: JournalOutcome) {
    return sql`EXISTS (SELECT 1 FROM ${outcomes} WHERE ${outcomes.userId} = ${this.owner}
      AND ${outcomes.id} = ${row.id} AND ${outcomes.revision} = ${row.revision})`;
  }
  private noteGuard(row: JournalDayNote) {
    return sql`EXISTS (SELECT 1 FROM ${notes} WHERE ${notes.userId} = ${this.owner}
      AND ${notes.id} = ${row.id} AND ${notes.revision} = ${row.revision})`;
  }
  private weekGuard(row: JournalWeek) {
    return row.revision === 0
      ? sql`NOT EXISTS (SELECT 1 FROM ${weeks} WHERE ${weeks.userId} = ${this.owner} AND ${weeks.weekStart} = ${row.weekStart})`
      : sql`EXISTS (SELECT 1 FROM ${weeks} WHERE ${weeks.userId} = ${this.owner}
        AND ${weeks.weekStart} = ${row.weekStart} AND ${weeks.revision} = ${row.revision})`;
  }
  private recordGuard(row: JournalRecord) {
    return sql`EXISTS (SELECT 1 FROM ${records} WHERE ${records.userId} = ${this.owner}
      AND ${records.id} = ${row.id} AND ${records.revision} = ${row.revision})`;
  }

  private async outcome(id: string): Promise<JournalOutcome> {
    parseJournal(journalIdSchema, id);
    const row = await this.db
      .select()
      .from(outcomes)
      .where(and(eq(outcomes.userId, this.owner), eq(outcomes.id, id)))
      .get();
    if (!row) throw new ApiError(404, 'Intention not found.');
    return publicRow(row);
  }
  private async dayNote(id: string): Promise<JournalDayNote> {
    parseJournal(journalIdSchema, id);
    const row = await this.db
      .select()
      .from(notes)
      .where(and(eq(notes.userId, this.owner), eq(notes.id, id)))
      .get();
    if (!row) throw new ApiError(404, 'Planned note not found.');
    return publicRow(row);
  }
  private async record(id: string): Promise<JournalRecord> {
    parseJournal(journalIdSchema, id);
    const row = await this.db
      .select()
      .from(records)
      .where(and(eq(records.userId, this.owner), eq(records.id, id)))
      .get();
    if (!row) throw new ApiError(404, 'Record not found.');
    return publicRow(row);
  }
  private async week(start: string): Promise<JournalWeek> {
    parseJournal(journalWeekSchema, start);
    const row = await this.db
      .select()
      .from(weeks)
      .where(and(eq(weeks.userId, this.owner), eq(weeks.weekStart, start)))
      .get();
    return row
      ? {
          weekStart: start,
          intentionsSetAt: row.intentionsSetAt,
          originals: originalIntentionsSchema.parse(
            JSON.parse(row.originalIntentionsJson),
          ),
          revision: row.revision,
        }
      : { weekStart: start, intentionsSetAt: null, originals: {}, revision: 0 };
  }
  private async weekOutcomes(start: string) {
    return (
      await this.db
        .select()
        .from(outcomes)
        .where(
          and(eq(outcomes.userId, this.owner), eq(outcomes.weekStart, start)),
        )
        .orderBy(asc(outcomes.position), asc(outcomes.id))
    ).map(publicRow);
  }

  private async relatedWeeks(
    items: { sourceId: string | null; successorId: string | null }[],
  ) {
    const ids = [
      ...new Set(
        items
          .flatMap((row) => [row.sourceId, row.successorId])
          .filter((id): id is string => !!id),
      ),
    ];
    if (!ids.length) return {};
    const linked: { id: string; weekStart: string }[] = [];
    for (let offset = 0; offset < ids.length; offset += 80) {
      const selected = ids.slice(offset, offset + 80);
      const [linkedOutcomes, linkedNotes] = await Promise.all([
        this.db
          .select({ id: outcomes.id, weekStart: outcomes.weekStart })
          .from(outcomes)
          .where(
            and(
              eq(outcomes.userId, this.owner),
              inArray(outcomes.id, selected),
            ),
          ),
        this.db
          .select({ id: notes.id, weekStart: notes.weekStart })
          .from(notes)
          .where(
            and(eq(notes.userId, this.owner), inArray(notes.id, selected)),
          ),
      ]);
      linked.push(...linkedOutcomes, ...linkedNotes);
    }
    return Object.fromEntries(linked.map((row) => [row.id, row.weekStart]));
  }

  async getWeek(start: string): Promise<JournalWeekData> {
    parseJournal(journalWeekSchema, start);
    const [week, intentions, dayNotes, earlierNotes, savedReviews] =
      await Promise.all([
        this.week(start),
        this.weekOutcomes(start),
        this.db
          .select()
          .from(notes)
          .where(and(eq(notes.userId, this.owner), eq(notes.weekStart, start)))
          .orderBy(asc(notes.date), asc(notes.position), asc(notes.id)),
        findWeeklyNote(this.db, this.owner, start),
        this.reviewRows('week', start),
      ]);
    const evidence = await this.db
      .select()
      .from(records)
      .where(
        and(
          eq(records.userId, this.owner),
          or(
            and(
              gte(records.actualDate, start),
              lte(records.actualDate, shiftDay(start, 6)),
            ),
            sql`${records.outcomeId} IN (SELECT ${outcomes.id} FROM ${outcomes} WHERE ${outcomes.userId} = ${this.owner} AND ${outcomes.weekStart} = ${start})`,
            sql`${records.dayNoteId} IN (SELECT ${notes.id} FROM ${notes} WHERE ${notes.userId} = ${this.owner} AND ${notes.weekStart} = ${start})`,
          ),
        ),
      )
      .orderBy(
        asc(records.actualDate),
        asc(records.createdAt),
        asc(records.id),
      );
    return {
      week,
      outcomes: intentions,
      dayNotes: dayNotes.map(publicRow),
      records: evidence.map(publicRow),
      earlierNotes,
      relatedWeeks: await this.relatedWeeks([...intentions, ...dayNotes]),
      reviews: savedReviews.map(({ id, status, revision, savedAt }) => ({
        id,
        status,
        revision,
        savedAt,
      })),
    };
  }

  async saveIntentions(start: string, input: unknown) {
    parseJournal(journalWeekSchema, start);
    const data = parseJournal(intentionsWriteSchema, input);
    const request = { start, ...data };
    const replay = await this.replay<{
      week: JournalWeek;
      outcomes: JournalOutcome[];
    }>(data.operationId, 'intentions', request);
    if (replay) return replay.value;
    const week = await this.week(start);
    checkRevision(week.revision, data.expectedRevision);
    const existing = await this.weekOutcomes(start);
    const byId = new Map(existing.map((item) => [item.id, item]));
    const next = new Map(byId);
    const now = new Date().toISOString();
    const guards = [
      this.weekGuard(week),
      ...existing.map((item) => this.outcomeGuard(item)),
    ];
    const writes: BatchItem<'sqlite'>[] = [];
    for (const edit of data.outcomes) {
      const current = byId.get(edit.id);
      checkRevision(current?.revision ?? 0, edit.expectedRevision);
      if (current && current.state !== 'intended')
        throw new ApiError(409, 'Reopen this intention before editing it.');
      const row: JournalOutcome = current
        ? {
            ...current,
            title: edit.title,
            note: edit.note,
            position: edit.position,
            revision: current.revision + 1,
            updatedAt: now,
          }
        : {
            id: edit.id,
            weekStart: start,
            title: edit.title,
            note: edit.note,
            position: edit.position,
            state: 'intended',
            lineageId: edit.id,
            sourceId: null,
            successorId: null,
            sourceCuriosityId: null,
            sourceQuestion: null,
            revision: 1,
            createdAt: now,
            updatedAt: now,
          };
      next.set(row.id, row);
      if (current)
        writes.push(
          this.db
            .update(outcomes)
            .set({
              title: row.title,
              note: row.note,
              position: row.position,
              revision: row.revision,
              updatedAt: now,
            })
            .where(
              and(
                eq(outcomes.userId, this.owner),
                eq(outcomes.id, row.id),
                eq(outcomes.revision, current.revision),
              ),
            ),
        );
      else {
        guards.push(
          sql`NOT EXISTS (SELECT 1 FROM ${outcomes} WHERE ${outcomes.id} = ${row.id})`,
        );
        writes.push(
          this.db.insert(outcomes).values({ ...row, userId: this.owner }),
        );
      }
    }
    if (next.size > JOURNAL_LIMITS.intentions)
      throw new ApiError(400, 'This week has too many intentions.');
    const nextOutcomes = [...next.values()].sort(
      (a, b) => a.position - b.position || a.id.localeCompare(b.id),
    );
    const nextWeek: JournalWeek = {
      ...week,
      revision: week.revision + 1,
      intentionsSetAt:
        week.intentionsSetAt ?? (data.setIntentions ? now : null),
    };
    if (nextWeek.intentionsSetAt) {
      const uncaptured = nextOutcomes.filter(
        (item) => item.state !== 'dropped',
      );
      if (
        new Set([
          ...Object.keys(week.originals),
          ...uncaptured.map((item) => item.id),
        ]).size > JOURNAL_LIMITS.originals
      )
        throw new ApiError(400, 'This week has too many original intentions.');
      nextWeek.originals = captureOriginals(
        week.originals,
        uncaptured,
        now,
        !!week.intentionsSetAt,
      );
    }
    writes.push(this.weekWrite(week, nextWeek, now));
    return this.atomic(
      data.operationId,
      'intentions',
      request,
      { week: nextWeek, outcomes: nextOutcomes },
      guards,
      writes,
      now,
    );
  }

  private weekWrite(
    before: JournalWeek,
    after: JournalWeek,
    now: string,
  ): BatchItem<'sqlite'> {
    const values = {
      intentionsSetAt: after.intentionsSetAt,
      originalIntentionsJson: JSON.stringify(after.originals),
      revision: after.revision,
      updatedAt: now,
    };
    return before.revision === 0
      ? this.db.insert(weeks).values({
          ...values,
          userId: this.owner,
          weekStart: before.weekStart,
          createdAt: now,
        })
      : this.db
          .update(weeks)
          .set(values)
          .where(
            and(
              eq(weeks.userId, this.owner),
              eq(weeks.weekStart, before.weekStart),
              eq(weeks.revision, before.revision),
            ),
          );
  }

  async createDayNote(input: unknown) {
    const data = parseJournal(dayNoteCreateSchema, input);
    const replay = await this.replay<JournalDayNote>(
      data.operationId,
      'create-note',
      data,
    );
    if (replay) return replay.value;
    const guards = [
      sql`NOT EXISTS (SELECT 1 FROM ${notes} WHERE ${notes.id} = ${data.id})`,
    ];
    if (data.outcomeId) {
      const outcome = await this.outcome(data.outcomeId);
      if (outcome.weekStart !== data.weekStart || outcome.state !== 'intended')
        throw new ApiError(400, 'Choose an open intention in this week.');
      guards.push(this.outcomeGuard(outcome));
    }
    const now = new Date().toISOString();
    const { operationId: _operation, ...fields } = data;
    const row: JournalDayNote = {
      ...fields,
      originalTitle: data.title,
      originalDate: data.date,
      state: 'open',
      lineageId: data.id,
      sourceId: null,
      successorId: null,
      revision: 1,
      createdAt: now,
      updatedAt: now,
    };
    return this.atomic(
      data.operationId,
      'create-note',
      data,
      row,
      guards,
      [this.db.insert(notes).values({ ...row, userId: this.owner })],
      now,
    );
  }

  async patchDayNote(id: string, input: unknown) {
    parseJournal(journalIdSchema, id);
    const data = parseJournal(dayNotePatchSchema, input);
    const request = { id, ...data };
    const replay = await this.replay<JournalDayNote>(
      data.operationId,
      'patch-note',
      request,
    );
    if (replay) return replay.value;
    const before = await this.dayNote(id);
    checkRevision(before.revision, data.expectedRevision);
    if (!['open', 'fulfilled'].includes(before.state))
      throw new ApiError(409, 'Reopen this note before editing it.');
    if (data.date && !dateInWeek(data.date, before.weekStart))
      throw new ApiError(
        400,
        'Use Carry forward to move this note to another week.',
      );
    const guards = [this.noteGuard(before)];
    if (data.outcomeId) {
      const outcome = await this.outcome(data.outcomeId);
      if (
        outcome.weekStart !== before.weekStart ||
        outcome.state !== 'intended'
      )
        throw new ApiError(400, 'Choose an open intention in this week.');
      guards.push(this.outcomeGuard(outcome));
    }
    const now = new Date().toISOString();
    const {
      operationId: _operation,
      expectedRevision: _revision,
      ...fields
    } = data;
    const row: JournalDayNote = {
      ...before,
      ...fields,
      revision: before.revision + 1,
      updatedAt: now,
    };
    return this.atomic(
      data.operationId,
      'patch-note',
      request,
      row,
      guards,
      [
        this.db
          .update(notes)
          .set({ ...fields, revision: row.revision, updatedAt: now })
          .where(
            and(
              eq(notes.userId, this.owner),
              eq(notes.id, id),
              eq(notes.revision, before.revision),
            ),
          ),
      ],
      now,
    );
  }

  private async evidenceLinks(
    outcomeId: string | null,
    dayNoteId: string | null,
  ) {
    const outcome = outcomeId ? await this.outcome(outcomeId) : null;
    const note = dayNoteId ? await this.dayNote(dayNoteId) : null;
    if (
      note &&
      outcome &&
      (note.weekStart !== outcome.weekStart ||
        (note.outcomeId && note.outcomeId !== outcome.id))
    )
      throw new ApiError(
        400,
        'Choose an intention and planned note from the same plan.',
      );
    return { outcome, note };
  }
  private recalculateNote(id: string, now: string): BatchItem<'sqlite'> {
    return this.db
      .update(notes)
      .set({
        state: sql`CASE WHEN EXISTS (SELECT 1 FROM ${records} WHERE ${records.userId} = ${this.owner}
        AND ${records.dayNoteId} = ${id} AND ${records.withdrawnAt} IS NULL AND ${records.kind} != 'progress')
        THEN 'fulfilled' ELSE 'open' END`,
        revision: sql`${notes.revision} + 1`,
        updatedAt: now,
      })
      .where(
        and(
          eq(notes.userId, this.owner),
          eq(notes.id, id),
          inArray(notes.state, ['open', 'fulfilled']),
        ),
      );
  }
  private recalculateOutcome(id: string, now: string): BatchItem<'sqlite'> {
    return this.db
      .update(outcomes)
      .set({
        state: sql`CASE WHEN EXISTS (SELECT 1 FROM ${records} WHERE ${records.userId} = ${this.owner}
        AND ${records.outcomeId} = ${id} AND ${records.withdrawnAt} IS NULL AND ${records.kind} = 'achievement')
        THEN 'achieved' ELSE 'intended' END`,
        revision: sql`${outcomes.revision} + 1`,
        updatedAt: now,
      })
      .where(
        and(
          eq(outcomes.userId, this.owner),
          eq(outcomes.id, id),
          inArray(outcomes.state, ['intended', 'achieved']),
        ),
      );
  }

  async createRecord(input: unknown) {
    const data = parseJournal(recordCreateSchema, input);
    const replay = await this.replay<JournalRecord>(
      data.operationId,
      'create-record',
      data,
    );
    if (replay) return replay.value;
    const { outcome, note } = await this.evidenceLinks(
      data.outcomeId,
      data.dayNoteId,
    );
    const now = new Date().toISOString();
    const { operationId: _operation, ...fields } = data;
    const row: JournalRecord = {
      ...fields,
      sourceTaskId: null,
      sourceKey: null,
      withdrawnAt: null,
      revision: 1,
      createdAt: now,
      updatedAt: now,
    };
    const guards = [
      sql`NOT EXISTS (SELECT 1 FROM ${records} WHERE ${records.id} = ${row.id})`,
    ];
    if (outcome) guards.push(this.outcomeGuard(outcome));
    if (note) guards.push(this.noteGuard(note));
    const writes: BatchItem<'sqlite'>[] = [
      this.db.insert(records).values({ ...row, userId: this.owner }),
    ];
    if (note && row.kind === 'accomplishment')
      writes.push(this.recalculateNote(note.id, now));
    return this.atomic(
      data.operationId,
      'create-record',
      data,
      row,
      guards,
      writes,
      now,
    );
  }

  async patchRecord(id: string, input: unknown) {
    parseJournal(journalIdSchema, id);
    const data = parseJournal(recordPatchSchema, input);
    const request = { id, ...data };
    const replay = await this.replay<JournalRecord>(
      data.operationId,
      'patch-record',
      request,
    );
    if (replay) return replay.value;
    const before = await this.record(id);
    checkRevision(before.revision, data.expectedRevision);
    if (
      before.kind === 'achievement' &&
      (data.kind !== undefined || data.outcomeId !== undefined)
    )
      throw new ApiError(
        400,
        'Withdraw this achievement and mark the intended outcome achieved explicitly.',
      );
    const now = new Date().toISOString();
    const {
      operationId: _operation,
      expectedRevision: _revision,
      withdrawn,
      ...fields
    } = data;
    const row: JournalRecord = {
      ...before,
      ...fields,
      revision: before.revision + 1,
      updatedAt: now,
      withdrawnAt:
        withdrawn === undefined ? before.withdrawnAt : withdrawn ? now : null,
    };
    const oldLinks = await this.evidenceLinks(
      before.outcomeId,
      before.dayNoteId,
    );
    const newLinks = await this.evidenceLinks(row.outcomeId, row.dayNoteId);
    const guards = [this.recordGuard(before)];
    const touchedNotes = new Map(
      [oldLinks.note, newLinks.note]
        .filter((item) => item !== null)
        .map((item) => [item.id, item]),
    );
    const touchedOutcomes = new Map(
      [oldLinks.outcome, newLinks.outcome]
        .filter((item) => item !== null)
        .map((item) => [item.id, item]),
    );
    for (const note of touchedNotes.values()) guards.push(this.noteGuard(note));
    for (const outcome of touchedOutcomes.values())
      guards.push(this.outcomeGuard(outcome));
    if (
      before.kind === 'achievement' &&
      !row.withdrawnAt &&
      newLinks.outcome?.state !== 'achieved' &&
      newLinks.outcome?.state !== 'intended'
    )
      throw new ApiError(
        409,
        'Reopen this intention before restoring its achievement.',
      );
    const writes: BatchItem<'sqlite'>[] = [
      this.db
        .update(records)
        .set({
          ...fields,
          withdrawnAt: row.withdrawnAt,
          revision: row.revision,
          updatedAt: now,
        })
        .where(
          and(
            eq(records.userId, this.owner),
            eq(records.id, id),
            eq(records.revision, before.revision),
          ),
        ),
    ];
    for (const note of touchedNotes.values())
      writes.push(this.recalculateNote(note.id, now));
    if (row.kind === 'achievement' && row.outcomeId)
      writes.push(this.recalculateOutcome(row.outcomeId, now));
    return this.atomic(
      data.operationId,
      'patch-record',
      request,
      row,
      guards,
      writes,
      now,
    );
  }

  async achieveOutcome(id: string, input: unknown) {
    parseJournal(journalIdSchema, id);
    const data = parseJournal(achievementSchema, input);
    const request = { id, ...data };
    const replay = await this.replay<JournalRecord>(
      data.operationId,
      'achieve',
      request,
    );
    if (replay) return replay.value;
    const outcome = await this.outcome(id);
    checkRevision(outcome.revision, data.expectedRevision);
    if (outcome.state !== 'intended')
      throw new ApiError(409, 'Only an open intention can be marked achieved.');
    const { note } = await this.evidenceLinks(id, data.dayNoteId);
    const now = new Date().toISOString();
    const row: JournalRecord = {
      id: crypto.randomUUID(),
      kind: 'achievement',
      actualDate: data.actualDate,
      title: data.title,
      detail: data.detail,
      outcomeId: id,
      dayNoteId: data.dayNoteId,
      sourceTaskId: null,
      sourceKey: null,
      withdrawnAt: null,
      revision: 1,
      createdAt: now,
      updatedAt: now,
    };
    const guards = [this.outcomeGuard(outcome)];
    if (note) guards.push(this.noteGuard(note));
    const writes: BatchItem<'sqlite'>[] = [
      this.db.insert(records).values({ ...row, userId: this.owner }),
      this.db
        .update(outcomes)
        .set({
          state: 'achieved',
          revision: outcome.revision + 1,
          updatedAt: now,
        })
        .where(
          and(
            eq(outcomes.userId, this.owner),
            eq(outcomes.id, id),
            eq(outcomes.revision, outcome.revision),
          ),
        ),
    ];
    if (note) writes.push(this.recalculateNote(note.id, now));
    return this.atomic(
      data.operationId,
      'achieve',
      request,
      row,
      guards,
      writes,
      now,
    );
  }

  async resolveDayNote(id: string, input: unknown) {
    parseJournal(journalIdSchema, id);
    const data = parseJournal(dayNoteResolveSchema, input);
    const request = { id, ...data };
    const replay = await this.replay<{
      source: JournalDayNote;
      successor: JournalDayNote | null;
    }>(data.operationId, 'resolve-note', request);
    if (replay) return replay.value;
    const before = await this.dayNote(id);
    checkRevision(before.revision, data.expectedRevision);
    const now = new Date().toISOString();
    if (data.action === 'reopen') {
      if (before.state !== 'dropped')
        throw new ApiError(409, 'Only a dropped note can be reopened.');
    } else if (before.state !== 'open')
      throw new ApiError(409, 'Only an open note can be carried or let go.');
    const guards = [this.noteGuard(before)];
    let successor: JournalDayNote | null = null;
    const source: JournalDayNote = {
      ...before,
      revision: before.revision + 1,
      updatedAt: now,
    };
    const writes: BatchItem<'sqlite'>[] = [];
    if (
      data.action === 'carry' &&
      dateInWeek(data.targetDate, before.weekStart)
    )
      source.date = data.targetDate;
    else if (data.action === 'carry') {
      if (data.targetDate <= shiftDay(before.weekStart, 6))
        throw new ApiError(400, 'Carry forward to a later week.');
      successor = {
        ...before,
        id: crypto.randomUUID(),
        weekStart: weekStart(data.targetDate),
        originalDate: data.targetDate,
        originalTitle: before.title,
        date: data.targetDate,
        sourceId: id,
        successorId: null,
        outcomeId: null,
        state: 'open',
        revision: 1,
        createdAt: now,
        updatedAt: now,
      };
      source.state = 'carried';
      source.successorId = successor.id;
      writes.push(
        this.db.insert(notes).values({ ...successor, userId: this.owner }),
      );
    } else source.state = data.action === 'drop' ? 'dropped' : 'open';
    writes.push(
      this.db
        .update(notes)
        .set({
          state: source.state,
          date: source.date,
          successorId: source.successorId,
          revision: source.revision,
          updatedAt: now,
        })
        .where(
          and(
            eq(notes.userId, this.owner),
            eq(notes.id, id),
            eq(notes.revision, before.revision),
          ),
        ),
    );
    if (data.action === 'reopen') writes.push(this.recalculateNote(id, now));
    // Reopening uses persisted evidence, including records made while dropped.
    if (data.action === 'reopen') {
      const evidence = await this.db
        .select({ id: records.id })
        .from(records)
        .where(
          and(
            eq(records.userId, this.owner),
            eq(records.dayNoteId, id),
            isNull(records.withdrawnAt),
            inArray(records.kind, ['accomplishment', 'achievement']),
          ),
        )
        .limit(1);
      source.state = evidence.length ? 'fulfilled' : 'open';
      source.revision += 1;
    }
    return this.atomic(
      data.operationId,
      'resolve-note',
      request,
      { source, successor },
      guards,
      writes,
      now,
    );
  }

  async resolveOutcome(id: string, input: unknown) {
    parseJournal(journalIdSchema, id);
    const data = parseJournal(outcomeResolveSchema, input);
    const request = { id, ...data };
    const replay = await this.replay<{
      source: JournalOutcome;
      successor: JournalOutcome | null;
      carriedNotes: JournalDayNote[];
    }>(data.operationId, 'resolve-outcome', request);
    if (replay) return replay.value;
    const before = await this.outcome(id);
    checkRevision(before.revision, data.expectedRevision);
    if (data.action === 'reopen') {
      if (!['dropped', 'achieved'].includes(before.state))
        throw new ApiError(
          409,
          'Only a dropped or achieved intention can be reopened.',
        );
    } else if (before.state !== 'intended')
      throw new ApiError(
        409,
        'Only an unfinished intention can be carried or let go.',
      );
    const now = new Date().toISOString();
    const guards = [this.outcomeGuard(before)];
    const source: JournalOutcome = {
      ...before,
      revision: before.revision + 1,
      updatedAt: now,
    };
    let successor: JournalOutcome | null = null;
    const carriedNotes: JournalDayNote[] = [];
    const writes: BatchItem<'sqlite'>[] = [];
    if (data.action === 'carry') {
      if (data.targetWeek <= before.weekStart)
        throw new ApiError(400, 'Carry forward to a later week.');
      const targetWeek = await this.week(data.targetWeek);
      const targetOutcomes = await this.weekOutcomes(data.targetWeek);
      if (targetOutcomes.length >= JOURNAL_LIMITS.intentions)
        throw new ApiError(400, 'The target week has too many intentions.');
      guards.push(
        this.weekGuard(targetWeek),
        ...targetOutcomes.map((item) => this.outcomeGuard(item)),
      );
      successor = {
        ...before,
        id: crypto.randomUUID(),
        weekStart: data.targetWeek,
        state: 'intended',
        sourceId: id,
        successorId: null,
        position: targetOutcomes.length,
        revision: 1,
        createdAt: now,
        updatedAt: now,
      };
      source.state = 'carried';
      source.successorId = successor.id;
      writes.push(
        this.db.insert(outcomes).values({ ...successor, userId: this.owner }),
      );
      for (const chosen of data.notes) {
        const note = await this.dayNote(chosen.id);
        checkRevision(note.revision, chosen.expectedRevision);
        if (
          note.outcomeId !== id ||
          note.weekStart !== before.weekStart ||
          note.state !== 'open'
        )
          throw new ApiError(
            400,
            'Carry only open notes associated with this intention.',
          );
        guards.push(this.noteGuard(note));
        const nextNote: JournalDayNote = {
          ...note,
          id: crypto.randomUUID(),
          weekStart: data.targetWeek,
          originalTitle: note.title,
          originalDate: chosen.date,
          date: chosen.date,
          outcomeId: successor.id,
          sourceId: note.id,
          successorId: null,
          state: 'open',
          revision: 1,
          createdAt: now,
          updatedAt: now,
        };
        carriedNotes.push(nextNote);
        writes.push(
          this.db.insert(notes).values({ ...nextNote, userId: this.owner }),
          this.db
            .update(notes)
            .set({
              state: 'carried',
              successorId: nextNote.id,
              revision: note.revision + 1,
              updatedAt: now,
            })
            .where(
              and(
                eq(notes.userId, this.owner),
                eq(notes.id, note.id),
                eq(notes.revision, note.revision),
              ),
            ),
        );
      }
      const unselected = (
        await this.db
          .select()
          .from(notes)
          .where(
            and(
              eq(notes.userId, this.owner),
              eq(notes.outcomeId, id),
              eq(notes.state, 'open'),
            ),
          )
      ).filter((note) => !data.notes.some((chosen) => chosen.id === note.id));
      for (const row of unselected) {
        guards.push(this.noteGuard(publicRow(row)));
        writes.push(
          this.db
            .update(notes)
            .set({
              outcomeId: null,
              revision: row.revision + 1,
              updatedAt: now,
            })
            .where(
              and(
                eq(notes.userId, this.owner),
                eq(notes.id, row.id),
                eq(notes.revision, row.revision),
              ),
            ),
        );
      }
      const nextWeek: JournalWeek = {
        ...targetWeek,
        revision: targetWeek.revision + 1,
      };
      if (targetWeek.intentionsSetAt) {
        if (
          Object.keys(targetWeek.originals).length >= JOURNAL_LIMITS.originals
        )
          throw new ApiError(
            400,
            'The target week has too many original intentions.',
          );
        nextWeek.originals = captureOriginals(
          targetWeek.originals,
          [successor],
          now,
          true,
        );
      }
      writes.push(this.weekWrite(targetWeek, nextWeek, now));
    } else {
      source.state = data.action === 'drop' ? 'dropped' : 'intended';
      if (data.action === 'reopen' && before.state === 'achieved') {
        const achievements = (
          await this.db
            .select()
            .from(records)
            .where(
              and(
                eq(records.userId, this.owner),
                eq(records.outcomeId, id),
                eq(records.kind, 'achievement'),
                isNull(records.withdrawnAt),
              ),
            )
        ).map(publicRow);
        const touchedNotes = new Map<string, JournalDayNote>();
        for (const record of achievements) {
          guards.push(this.recordGuard(record));
          if (record.dayNoteId) {
            const note = await this.dayNote(record.dayNoteId);
            touchedNotes.set(note.id, note);
          }
        }
        writes.push(
          this.db
            .update(records)
            .set({
              withdrawnAt: now,
              updatedAt: now,
              revision: sql`${records.revision} + 1`,
            })
            .where(
              and(
                eq(records.userId, this.owner),
                eq(records.outcomeId, id),
                eq(records.kind, 'achievement'),
                isNull(records.withdrawnAt),
              ),
            ),
        );
        for (const note of touchedNotes.values()) {
          guards.push(this.noteGuard(note));
          writes.push(this.recalculateNote(note.id, now));
        }
      }
    }
    writes.push(
      this.db
        .update(outcomes)
        .set({
          state: source.state,
          successorId: source.successorId,
          revision: source.revision,
          updatedAt: now,
        })
        .where(
          and(
            eq(outcomes.userId, this.owner),
            eq(outcomes.id, id),
            eq(outcomes.revision, before.revision),
          ),
        ),
    );
    return this.atomic(
      data.operationId,
      'resolve-outcome',
      request,
      { source, successor, carriedNotes },
      guards,
      writes,
      now,
    );
  }

  async getMonth(month: string) {
    parseJournal(journalMonthSchema, month);
    const bounds = monthBounds(month);
    const grid = monthGrid(month);
    const [focus, plan, actual, intentions, history, savedReviews] =
      await Promise.all([
        this.db
          .select()
          .from(months)
          .where(and(eq(months.userId, this.owner), eq(months.month, month)))
          .get(),
        this.db
          .select()
          .from(notes)
          .where(
            and(
              eq(notes.userId, this.owner),
              gte(notes.date, grid.start),
              lte(notes.date, grid.end),
            ),
          )
          .orderBy(asc(notes.date), asc(notes.position), asc(notes.id)),
        this.db
          .select()
          .from(records)
          .where(
            and(
              eq(records.userId, this.owner),
              gte(records.actualDate, grid.start),
              lte(records.actualDate, grid.end),
              isNull(records.withdrawnAt),
            ),
          )
          .orderBy(asc(records.actualDate), asc(records.id)),
        this.db
          .select()
          .from(outcomes)
          .where(
            and(
              eq(outcomes.userId, this.owner),
              inArray(outcomes.weekStart, grid.weeks),
            ),
          )
          .orderBy(
            asc(outcomes.weekStart),
            asc(outcomes.position),
            asc(outcomes.id),
          ),
        this.db
          .select()
          .from(notes)
          .where(
            and(
              eq(notes.userId, this.owner),
              gte(notes.originalDate, bounds.first),
              lte(notes.originalDate, bounds.last),
            ),
          )
          .orderBy(asc(notes.originalDate), asc(notes.position), asc(notes.id)),
        this.reviewRows('month', month),
      ]);
    return {
      month,
      grid,
      focus: focus ? publicRow(focus) : null,
      dayNotes: plan.map(publicRow),
      records: actual.map(publicRow),
      outcomes: intentions.map(publicRow),
      originalDayNotes: history.map(publicRow),
      reviews: savedReviews.map(({ id, status, revision, savedAt }) => ({
        id,
        status,
        revision,
        savedAt,
      })),
    };
  }

  async patchMonth(month: string, input: unknown) {
    parseJournal(journalMonthSchema, month);
    const data = parseJournal(monthPatchSchema, input);
    const request = { month, ...data };
    const replay = await this.replay<JournalMonth>(
      data.operationId,
      'month',
      request,
    );
    if (replay) return replay.value;
    const before = await this.db
      .select()
      .from(months)
      .where(and(eq(months.userId, this.owner), eq(months.month, month)))
      .get();
    checkRevision(before?.revision ?? 0, data.expectedRevision);
    const now = new Date().toISOString();
    const focus = data.focus ?? before?.focus ?? '';
    const row: JournalMonth = {
      month,
      focus,
      note: data.note ?? before?.note ?? '',
      originalFocus: before?.originalFocus ?? (focus ? focus : null),
      revision: (before?.revision ?? 0) + 1,
      createdAt: before?.createdAt ?? now,
      updatedAt: now,
    };
    const guard = before
      ? sql`EXISTS (SELECT 1 FROM ${months} WHERE ${months.userId} = ${this.owner}
      AND ${months.month} = ${month} AND ${months.revision} = ${before.revision})`
      : sql`NOT EXISTS (SELECT 1 FROM ${months} WHERE ${months.userId} = ${this.owner} AND ${months.month} = ${month})`;
    const write = before
      ? this.db
          .update(months)
          .set(row)
          .where(
            and(
              eq(months.userId, this.owner),
              eq(months.month, month),
              eq(months.revision, before.revision),
            ),
          )
      : this.db.insert(months).values({ ...row, userId: this.owner });
    return this.atomic(
      data.operationId,
      'month',
      request,
      row,
      [guard],
      [write],
      now,
    );
  }

  async listCuriosity(archived = false): Promise<CuriosityItem[]> {
    const rows = await this.db
      .select()
      .from(curiosity)
      .where(
        and(
          eq(curiosity.userId, this.owner),
          archived
            ? isNotNull(curiosity.archivedAt)
            : isNull(curiosity.archivedAt),
        ),
      )
      .orderBy(asc(curiosity.position), asc(curiosity.createdAt))
      .limit(500);
    const uses = await this.db
      .select({ id: outcomes.sourceCuriosityId, week: outcomes.weekStart })
      .from(outcomes)
      .where(
        and(
          eq(outcomes.userId, this.owner),
          isNotNull(outcomes.sourceCuriosityId),
        ),
      )
      .orderBy(desc(outcomes.createdAt));
    return rows.map((row) => ({
      ...publicRow(row),
      lastWeek: uses.find((use) => use.id === row.id)?.week ?? null,
    }));
  }
  private async curiosityItem(id: string) {
    parseJournal(journalIdSchema, id);
    const row = await this.db
      .select()
      .from(curiosity)
      .where(and(eq(curiosity.userId, this.owner), eq(curiosity.id, id)))
      .get();
    if (!row) throw new ApiError(404, 'Question not found.');
    return row;
  }
  async createCuriosity(input: unknown) {
    const data = parseJournal(curiosityCreateSchema, input);
    const replay = await this.replay<CuriosityItem>(
      data.operationId,
      'create-curiosity',
      data,
    );
    if (replay) return replay.value;
    const now = new Date().toISOString();
    const { operationId: _operation, ...fields } = data;
    const row: CuriosityItem = {
      ...fields,
      archivedAt: null,
      revision: 1,
      createdAt: now,
      updatedAt: now,
      lastWeek: null,
    };
    return this.atomic(
      data.operationId,
      'create-curiosity',
      data,
      row,
      [
        sql`NOT EXISTS (SELECT 1 FROM ${curiosity} WHERE ${curiosity.id} = ${row.id})`,
      ],
      [
        this.db.insert(curiosity).values({
          ...fields,
          userId: this.owner,
          archivedAt: null,
          revision: 1,
          createdAt: now,
          updatedAt: now,
        }),
      ],
      now,
    );
  }
  async patchCuriosity(id: string, input: unknown) {
    const data = parseJournal(curiosityPatchSchema, input);
    const request = { id, ...data };
    const replay = await this.replay<CuriosityItem>(
      data.operationId,
      'patch-curiosity',
      request,
    );
    if (replay) return replay.value;
    const before = await this.curiosityItem(id);
    checkRevision(before.revision, data.expectedRevision);
    const now = new Date().toISOString();
    const {
      operationId: _operation,
      expectedRevision: _revision,
      archived,
      ...fields
    } = data;
    const archivedAt =
      archived === undefined ? before.archivedAt : archived ? now : null;
    const uses = await this.db
      .select({ week: outcomes.weekStart })
      .from(outcomes)
      .where(
        and(
          eq(outcomes.userId, this.owner),
          eq(outcomes.sourceCuriosityId, id),
        ),
      )
      .orderBy(desc(outcomes.createdAt))
      .limit(1);
    const row: CuriosityItem = {
      ...publicRow(before),
      ...fields,
      archivedAt,
      revision: before.revision + 1,
      updatedAt: now,
      lastWeek: uses[0]?.week ?? null,
    };
    return this.atomic(
      data.operationId,
      'patch-curiosity',
      request,
      row,
      [
        sql`EXISTS (SELECT 1 FROM ${curiosity} WHERE ${curiosity.userId} = ${this.owner} AND ${curiosity.id} = ${id} AND ${curiosity.revision} = ${before.revision})`,
      ],
      [
        this.db
          .update(curiosity)
          .set({
            ...fields,
            archivedAt,
            revision: row.revision,
            updatedAt: now,
          })
          .where(
            and(
              eq(curiosity.userId, this.owner),
              eq(curiosity.id, id),
              eq(curiosity.revision, before.revision),
            ),
          ),
      ],
      now,
    );
  }
  async useCuriosity(id: string, input: unknown) {
    const data = parseJournal(curiosityUseSchema, input);
    const request = { id, ...data };
    const replay = await this.replay<JournalOutcome>(
      data.operationId,
      'use-curiosity',
      request,
    );
    if (replay) return replay.value;
    const item = await this.curiosityItem(id);
    checkRevision(item.revision, data.expectedRevision);
    if (item.archivedAt)
      throw new ApiError(409, 'Restore this question before using it.');
    const target = await this.week(data.targetWeek);
    const existing = await this.weekOutcomes(data.targetWeek);
    if (existing.length >= JOURNAL_LIMITS.intentions)
      throw new ApiError(400, 'This week has too many intentions.');
    const now = new Date().toISOString();
    const outcomeId = crypto.randomUUID();
    const row: JournalOutcome = {
      id: outcomeId,
      weekStart: data.targetWeek,
      title: item.question,
      note: item.note,
      position: existing.length,
      state: 'intended',
      lineageId: outcomeId,
      sourceId: null,
      successorId: null,
      sourceCuriosityId: id,
      sourceQuestion: item.question,
      revision: 1,
      createdAt: now,
      updatedAt: now,
    };
    const next: JournalWeek = { ...target, revision: target.revision + 1 };
    if (target.intentionsSetAt)
      next.originals = captureOriginals(target.originals, [row], now, true);
    return this.atomic(
      data.operationId,
      'use-curiosity',
      request,
      row,
      [
        this.weekGuard(target),
        ...existing.map((entry) => this.outcomeGuard(entry)),
        sql`EXISTS (SELECT 1 FROM ${curiosity} WHERE ${curiosity.userId} = ${this.owner} AND ${curiosity.id} = ${id} AND ${curiosity.revision} = ${item.revision})`,
      ],
      [
        this.db.insert(outcomes).values({ ...row, userId: this.owner }),
        this.weekWrite(target, next, now),
      ],
      now,
    );
  }

  async importTasks(input: unknown) {
    const data = parseJournal(importTasksSchema, input);
    const replay = await this.replay<JournalRecord[]>(
      data.operationId,
      'import-tasks',
      data,
    );
    if (replay) return replay.value;
    const { outcome, note } = await this.evidenceLinks(
      data.outcomeId,
      data.dayNoteId,
    );
    const existing: (typeof records.$inferSelect)[] = [];
    const selected: (typeof tasks.$inferSelect)[] = [];
    for (let offset = 0; offset < data.taskIds.length; offset += 80) {
      const ids = data.taskIds.slice(offset, offset + 80);
      const [imported, taskRows] = await Promise.all([
        this.db
          .select()
          .from(records)
          .where(
            and(
              eq(records.userId, this.owner),
              inArray(
                records.sourceKey,
                ids.map((id) => 'task:' + id),
              ),
            ),
          ),
        this.db
          .select()
          .from(tasks)
          .where(and(eq(tasks.userId, this.owner), inArray(tasks.id, ids))),
      ]);
      existing.push(...imported);
      selected.push(...taskRows);
    }
    const byKey = new Map(
      existing.map((row) => [row.sourceKey, publicRow(row)]),
    );
    const now = new Date().toISOString();
    const guards: SQL[] = [];
    const writes: BatchItem<'sqlite'>[] = [];
    const result: JournalRecord[] = [];
    if (outcome) guards.push(this.outcomeGuard(outcome));
    if (note) guards.push(this.noteGuard(note));
    for (const id of data.taskIds) {
      const already = byKey.get('task:' + id);
      if (already) {
        result.push(already);
        continue;
      }
      const task = selected.find((row) => row.id === id);
      if (!task) throw new ApiError(404, 'Selected task not found.');
      if (!task.completedAt)
        throw new ApiError(400, 'Select only completed tasks.');
      const row: JournalRecord = {
        id: crypto.randomUUID(),
        title: task.title,
        detail: task.notes,
        actualDate: dayKey(new Date(task.completedAt)),
        kind: 'accomplishment',
        outcomeId: data.outcomeId,
        dayNoteId: data.dayNoteId,
        sourceTaskId: task.id,
        sourceKey: 'task:' + id,
        withdrawnAt: null,
        revision: 1,
        createdAt: now,
        updatedAt: now,
      };
      result.push(row);
      guards.push(
        sql`EXISTS (SELECT 1 FROM ${tasks} WHERE ${tasks.userId} = ${this.owner} AND ${tasks.id} = ${id}
        AND ${tasks.completedAt} = ${task.completedAt} AND ${tasks.updatedAt} = ${task.updatedAt})`,
        sql`NOT EXISTS (SELECT 1 FROM ${records} WHERE ${records.userId} = ${this.owner} AND ${records.sourceKey} = ${row.sourceKey})`,
      );
      writes.push(
        this.db.insert(records).values({ ...row, userId: this.owner }),
      );
    }
    if (note && writes.length) writes.push(this.recalculateNote(note.id, now));
    return this.atomic(
      data.operationId,
      'import-tasks',
      data,
      result,
      guards,
      writes,
      now,
    );
  }

  private reviewRow(row: typeof reviews.$inferSelect): JournalReview {
    const { userId: _owner, snapshotJson, ...fields } = row;
    reviewSnapshotSchema.parse(JSON.parse(snapshotJson));
    return {
      ...fields,
      snapshot: JSON.parse(snapshotJson) as JournalReviewSnapshot,
    };
  }
  private async reviewRows(type: 'week' | 'month', start: string) {
    return this.db
      .select()
      .from(reviews)
      .where(
        and(
          eq(reviews.userId, this.owner),
          eq(reviews.periodType, type),
          eq(reviews.periodStart, start),
        ),
      )
      .orderBy(desc(reviews.revision))
      .limit(100);
  }
  private async snapshot(
    type: 'week' | 'month',
    start: string,
  ): Promise<JournalReviewSnapshot> {
    if (type === 'week') {
      const period = await this.getWeek(start);
      return {
        version: 1,
        periodType: type,
        periodStart: start,
        focus: null,
        relatedWeeks: period.relatedWeeks,
        originals: period.week.originals,
        outcomes: period.outcomes,
        dayNotes: period.dayNotes,
        records: period.records,
        draftIds: period.outcomes
          .filter(
            (row) =>
              !Object.hasOwn(period.week.originals, row.id) &&
              row.state !== 'dropped',
          )
          .map((row) => row.id),
        earlierNotes: {
          plan: period.earlierNotes.plan,
          review: period.earlierNotes.review,
        },
        weekReflections: [],
      };
    }
    const month = await this.getMonth(start);
    const ownedOutcomes = month.outcomes.filter(
      (row) => row.weekStart.slice(0, 7) === start,
    );
    const originals: JournalWeek['originals'] = {};
    for (const key of new Set(ownedOutcomes.map((row) => row.weekStart)))
      Object.assign(originals, (await this.week(key)).originals);
    const saved = await this.db
      .select()
      .from(reviews)
      .where(
        and(
          eq(reviews.userId, this.owner),
          eq(reviews.periodType, 'week'),
          gte(reviews.periodStart, start + '-01'),
          lte(reviews.periodStart, monthBounds(start).last),
        ),
      )
      .orderBy(desc(reviews.revision));
    const unique = new Map<string, typeof reviews.$inferSelect>();
    for (const row of saved)
      if (!unique.has(row.periodStart)) unique.set(row.periodStart, row);
    return {
      version: 1,
      periodType: type,
      periodStart: start,
      focus: month.focus,
      relatedWeeks: await this.relatedWeeks([
        ...ownedOutcomes,
        ...month.originalDayNotes,
      ]),
      originals,
      outcomes: ownedOutcomes,
      dayNotes: month.originalDayNotes,
      records: month.records.filter(
        (row) => row.actualDate.slice(0, 7) === start,
      ),
      draftIds: ownedOutcomes
        .filter(
          (row) => !Object.hasOwn(originals, row.id) && row.state !== 'dropped',
        )
        .map((row) => row.id),
      earlierNotes: null,
      weekReflections: [...unique.values()].map((row) => ({
        weekStart: row.periodStart,
        revision: row.revision,
        progressed: row.progressed,
        didNot: row.didNot,
        change: row.change,
      })),
    };
  }
  async getReviews(type: string, start: string) {
    if (type !== 'week' && type !== 'month')
      throw new ApiError(400, 'Choose a week or month review.');
    parseJournal(
      type === 'week' ? journalWeekSchema : journalMonthSchema,
      start,
    );
    const [rows, live] = await Promise.all([
      this.reviewRows(type, start),
      this.snapshot(type, start),
    ]);
    const revisions = rows.map((row) => this.reviewRow(row));
    return {
      revisions,
      live,
      newChanges:
        !!revisions[0] &&
        requestJson(live) !== requestJson(revisions[0].snapshot),
    };
  }
  async saveReview(input: unknown) {
    const data = parseJournal(reviewWriteSchema, input);
    const replay = await this.replay<JournalReview>(
      data.operationId,
      'review',
      data,
    );
    if (replay) return replay.value;
    // Every journal mutation records an operation in the same transaction.
    // Assert this version before saving to detect additions as well as edits
    // that occur while the server is materializing the frozen snapshot.
    const version = await this.db
      .select({ count: sql<number>`count(*)` })
      .from(operations)
      .where(eq(operations.userId, this.owner))
      .get();
    const previous = (
      await this.reviewRows(data.periodType, data.periodStart)
    )[0];
    checkRevision(previous?.revision ?? 0, data.expectedRevision);
    if (previous?.status === 'closed' && !data.revise)
      throw new ApiError(
        409,
        'Choose Revise to save a new version of this review.',
      );
    const snapshot = await this.snapshot(data.periodType, data.periodStart);
    reviewSnapshotSchema.parse(snapshot);
    if (new TextEncoder().encode(JSON.stringify(snapshot)).byteLength > 1000000)
      throw new ApiError(400, 'This review contains too much writing.');
    if (data.status === 'closed') {
      const last =
        data.periodType === 'week'
          ? shiftDay(data.periodStart, 6)
          : monthBounds(data.periodStart).last;
      const commitments = snapshot.outcomes.filter(
        (row) =>
          data.periodType === 'week' || shiftDay(row.weekStart, 6) <= last,
      );
      if (commitments.some((row) => snapshot.draftIds.includes(row.id)))
        throw new ApiError(
          409,
          'Set draft intentions or explicitly let them go before closing this review.',
        );
      if (
        commitments.some((row) => row.state === 'intended') ||
        snapshot.dayNotes.some(
          (row) => row.state === 'open' && row.date <= last,
        )
      )
        throw new ApiError(
          409,
          'Carry forward or let go of unfinished intentions and notes before closing this review.',
        );
    }
    const now = new Date().toISOString();
    const row: JournalReview = {
      id: crypto.randomUUID(),
      periodType: data.periodType,
      periodStart: data.periodStart,
      status: data.status,
      revision: (previous?.revision ?? 0) + 1,
      snapshot,
      progressed: data.progressed,
      didNot: data.didNot,
      change: data.change,
      savedAt: now,
    };
    const { snapshot: _snapshot, ...fields } = row;
    return this.atomic(
      data.operationId,
      'review',
      data,
      row,
      [
        sql`(SELECT count(*) FROM ${operations} WHERE ${operations.userId} = ${this.owner}) = ${version?.count ?? 0}`,
        ...(snapshot.earlierNotes
          ? [
              sql`COALESCE((SELECT ${weeklyNotes.plan} FROM ${weeklyNotes} WHERE ${weeklyNotes.userId} = ${this.owner} AND ${weeklyNotes.weekStart} = ${data.periodStart}), '') = ${snapshot.earlierNotes.plan}`,
              sql`COALESCE((SELECT ${weeklyNotes.review} FROM ${weeklyNotes} WHERE ${weeklyNotes.userId} = ${this.owner} AND ${weeklyNotes.weekStart} = ${data.periodStart}), '') = ${snapshot.earlierNotes.review}`,
            ]
          : []),
      ],
      [
        this.db.insert(reviews).values({
          ...fields,
          userId: this.owner,
          snapshotJson: JSON.stringify(snapshot),
        }),
      ],
      now,
    );
  }
}
