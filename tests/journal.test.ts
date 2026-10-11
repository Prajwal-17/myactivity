import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'vitest';
import { createDatabase, addUser } from './d1';
import { JournalRepository } from '../src/features/journal/server/repository';
import { ApiError } from '../src/app/api/_lib/http';
import { dayKey } from '../src/lib/dates';
import {
  isJournalDate,
  isJournalWeek,
  monthGrid,
  monthlyRollup,
} from '../src/features/journal/dates';
import {
  dayNoteCreateSchema,
  originalIntentionsSchema,
} from '../src/features/journal/domain';

const week = '2026-10-05';
let fixture: Awaited<ReturnType<typeof createDatabase>>;
let alice: JournalRepository;
let bob: JournalRepository;
let operation = 0;
const op = () => `operation-${++operation}`;
const isStatus = (status: number) => (error: unknown) =>
  error instanceof ApiError && error.status === status;

async function intentions(
  ids = ['demo', 'sync', 'models'],
  setIntentions = true,
  start = week,
) {
  const current = await alice.getWeek(start);
  return alice.saveIntentions(start, {
    operationId: op(),
    expectedRevision: current.week.revision,
    setIntentions,
    outcomes: ids.map((id, position) => ({
      id,
      expectedRevision: 0,
      title: `Intention ${id}`,
      note: '',
      position,
    })),
  });
}
async function note(
  id = 'read',
  outcomeId: string | null = null,
  date = '2026-10-06',
) {
  return alice.createDayNote({
    operationId: op(),
    id,
    weekStart: week,
    title: 'Read about sync',
    date,
    outcomeId,
  });
}
async function record(
  id: string,
  kind: 'progress' | 'accomplishment',
  outcomeId: string | null = null,
  dayNoteId: string | null = null,
  actualDate = '2026-10-07',
) {
  return alice.createRecord({
    operationId: op(),
    id,
    kind,
    title: `Recorded ${id}`,
    actualDate,
    outcomeId,
    dayNoteId,
  });
}

beforeEach(async () => {
  fixture = await createDatabase();
  addUser(fixture.database, 'alice', 'alice@example.com');
  addUser(fixture.database, 'bob', 'bob@example.com');
  alice = new JournalRepository(fixture.db, 'alice');
  bob = new JournalRepository(fixture.db, 'bob');
  operation = 0;
});
afterEach(() => fixture.database.close());

describe('journal dates and monthly history', () => {
  it('checks real dates, leap days, Mondays, and India-local completion dates', () => {
    for (const date of ['2024-02-29', '2026-12-31', '2027-01-01'])
      assert.equal(isJournalDate(date), true);
    for (const date of [
      '2026-02-29',
      '2026-02-30',
      '2026-13-01',
      '2026-00-10',
      '2026-10-32',
      '0000-01-01',
      '2026-1-05',
    ])
      assert.equal(isJournalDate(date), false);
    assert.equal(isJournalWeek('2026-12-28'), true);
    assert.equal(isJournalWeek('2027-01-01'), false);
    assert.equal(dayKey(new Date('2026-12-31T19:00:00Z')), '2027-01-01');
    assert.equal(monthGrid('2027-01').start, '2026-12-28');
    assert.equal(monthGrid('2027-01').end, '2027-01-31');
    assert.equal(monthGrid('2024-02').days.length, 35);
    assert.equal(monthGrid('2026-03').days.length, 42);
  });

  it('assigns undated intentions to Monday, notes to originals, and evidence to actual dates', () => {
    const data = {
      outcomes: [{ weekStart: '2026-12-28' }],
      dayNotes: [{ originalDate: '2026-12-31', date: '2027-01-01' }],
      records: [
        { actualDate: '2027-01-02', withdrawnAt: null },
        { actualDate: '2027-01-03', withdrawnAt: '2027-01-04' },
      ],
    };
    const december = monthlyRollup('2026-12', data);
    const january = monthlyRollup('2027-01', data);
    assert.equal(december.outcomes.length, 1);
    assert.equal(january.outcomes.length, 0);
    assert.equal(december.dayNotes[0].movedTo, '2027-01-01');
    assert.equal(january.dayNotes.length, 0);
    assert.equal(december.records.length, 0);
    assert.equal(january.records.length, 1);
  });
});

describe('original intentions and dated writing', () => {
  it('persists three undated intentions, previews the month, and isolates owners', async () => {
    await intentions();
    const reloaded = await new JournalRepository(fixture.db, 'alice').getWeek(
      week,
    );
    assert.equal(reloaded.outcomes.length, 3);
    assert.equal(reloaded.dayNotes.length, 0);
    assert.equal(Object.keys(reloaded.week.originals).length, 3);
    assert.equal((await alice.getMonth('2026-10')).outcomes.length, 3);
    assert.equal((await bob.getWeek(week)).outcomes.length, 0);
    assert.equal((await bob.getMonth('2026-10')).outcomes.length, 0);
    assert.equal('userId' in reloaded.outcomes[0], false);
  });

  it('edits drafts, commits their current text once, and labels only later additions', async () => {
    await intentions(['sync'], false);
    assert.deepEqual((await alice.getWeek(week)).week.originals, {});
    await alice.saveIntentions(week, {
      operationId: op(),
      expectedRevision: 1,
      setIntentions: true,
      outcomes: [
        {
          id: 'sync',
          expectedRevision: 1,
          title: 'Understand synchronization',
          position: 0,
        },
      ],
    });
    const committed = (await alice.getWeek(week)).week.originals;
    assert.equal(committed.sync.title, 'Understand synchronization');
    assert.equal(committed.sync.addedLater, false);
    await alice.saveIntentions(week, {
      operationId: op(),
      expectedRevision: 2,
      setIntentions: false,
      outcomes: [
        {
          id: 'sync',
          expectedRevision: 2,
          title: 'Understand the whole protocol',
          position: 2,
        },
        {
          id: 'later',
          expectedRevision: 0,
          title: 'Explore a new question',
          position: 1,
        },
      ],
    });
    const result = await alice.getWeek(week);
    assert.deepEqual(result.week.originals.sync, committed.sync);
    assert.equal(result.week.originals.later.addedLater, true);
    assert.equal(
      result.outcomes.find((item) => item.id === 'sync')?.title,
      'Understand the whole protocol',
    );
    assert.equal(
      originalIntentionsSchema.safeParse(result.week.originals).success,
      true,
    );
  });

  it('rejects forged originals, malformed dates, duplicate IDs, and missing revisions', async () => {
    assert.equal(
      dayNoteCreateSchema.safeParse({
        operationId: op(),
        id: 'note',
        weekStart: week,
        title: 'Plan',
        date: '2026-10-12',
      }).success,
      false,
    );
    await assert.rejects(note('note', null, '2026-02-30'), isStatus(400));
    await assert.rejects(
      alice.saveIntentions(week, {
        operationId: op(),
        expectedRevision: 0,
        setIntentions: true,
        outcomes: [
          {
            id: '__proto__',
            expectedRevision: 0,
            title: 'Forged',
            position: 0,
          },
        ],
      }),
      isStatus(400),
    );
    await intentions(['sync']);
    await assert.rejects(
      alice.saveIntentions(week, {
        operationId: op(),
        expectedRevision: 1,
        setIntentions: true,
        originals: {},
        outcomes: [],
      }),
      isStatus(400),
    );
    await assert.rejects(
      alice.saveIntentions(week, {
        operationId: op(),
        expectedRevision: 0,
        setIntentions: true,
        outcomes: [],
      }),
      isStatus(409),
    );
    await assert.rejects(
      alice.saveIntentions(week, {
        operationId: op(),
        expectedRevision: 1,
        setIntentions: true,
        outcomes: [
          { id: 'sync', expectedRevision: 0, title: 'Overwrite', position: 0 },
        ],
      }),
      isStatus(409),
    );
  });

  it('captures independent notes immediately and preserves originals during same-week month-end moves', async () => {
    const original = await alice.createDayNote({
      operationId: op(),
      id: 'year-end',
      weekStart: '2026-12-28',
      title: 'Draft the demo',
      date: '2026-12-31',
    });
    const moved = await alice.patchDayNote(original.id, {
      operationId: op(),
      expectedRevision: 1,
      title: 'Polish the demo',
      date: '2027-01-01',
    });
    assert.equal(moved.originalTitle, 'Draft the demo');
    assert.equal(moved.originalDate, '2026-12-31');
    assert.equal(moved.weekStart, '2026-12-28');
    assert.equal(
      (await alice.getMonth('2026-12')).originalDayNotes[0].originalDate,
      '2026-12-31',
    );
    assert.equal((await alice.getMonth('2027-01')).originalDayNotes.length, 0);
    await assert.rejects(
      alice.patchDayNote(original.id, {
        operationId: op(),
        expectedRevision: 2,
        date: '2027-01-04',
      }),
      isStatus(400),
    );
    await assert.rejects(
      alice.patchDayNote(original.id, {
        operationId: op(),
        expectedRevision: 2,
        originalTitle: 'Rewrite history',
      }),
      isStatus(400),
    );
  });

  it('keeps legacy weekly notes readable without manufacturing structured history', async () => {
    fixture.database
      .prepare('INSERT INTO weekly_notes VALUES (?, ?, ?, ?, ?, ?)')
      .run(
        'alice',
        week,
        '# Earlier plan',
        'Earlier review',
        '2026-10-05T00:00:00Z',
        '2026-10-05T00:00:00Z',
      );
    const result = await alice.getWeek(week);
    assert.equal(result.earlierNotes.plan, '# Earlier plan');
    assert.equal(result.earlierNotes.review, 'Earlier review');
    assert.deepEqual(result.week.originals, {});
  });
});

describe('progress, accomplishment, achievement, and correction', () => {
  it('records progress without fulfilling a note or achieving its intention', async () => {
    await intentions(['sync']);
    await note('read', 'sync');
    await record('found-race', 'progress', 'sync', 'read');
    const result = await alice.getWeek(week);
    assert.equal(result.outcomes[0].state, 'intended');
    assert.equal(result.dayNotes[0].state, 'open');
    assert.equal(result.records[0].kind, 'progress');
  });

  it('fulfills a planned note without achieving its intention and reopens it when the last link is removed', async () => {
    await intentions(['sync']);
    await note('read', 'sync');
    await record('first', 'accomplishment', 'sync', 'read');
    await record('second', 'accomplishment', 'sync', 'read');
    assert.equal((await alice.getWeek(week)).outcomes[0].state, 'intended');
    assert.equal((await alice.getWeek(week)).dayNotes[0].state, 'fulfilled');
    await alice.patchRecord('first', {
      operationId: op(),
      expectedRevision: 1,
      dayNoteId: null,
    });
    assert.equal((await alice.getWeek(week)).dayNotes[0].state, 'fulfilled');
    await alice.patchRecord('second', {
      operationId: op(),
      expectedRevision: 1,
      withdrawn: true,
    });
    assert.equal((await alice.getWeek(week)).dayNotes[0].state, 'open');
    await alice.patchRecord('second', {
      operationId: op(),
      expectedRevision: 2,
      withdrawn: false,
    });
    assert.equal((await alice.getWeek(week)).dayNotes[0].state, 'fulfilled');
  });

  it('recalculates both notes when correcting links and changing progress to accomplishment', async () => {
    await note('one');
    await note('two');
    await record('evidence', 'accomplishment', null, 'one');
    await alice.patchRecord('evidence', {
      operationId: op(),
      expectedRevision: 1,
      dayNoteId: 'two',
    });
    let result = await alice.getWeek(week);
    assert.equal(
      result.dayNotes.find((item) => item.id === 'one')?.state,
      'open',
    );
    assert.equal(
      result.dayNotes.find((item) => item.id === 'two')?.state,
      'fulfilled',
    );
    await alice.patchRecord('evidence', {
      operationId: op(),
      expectedRevision: 2,
      kind: 'progress',
    });
    result = await alice.getWeek(week);
    assert.equal(
      result.dayNotes.find((item) => item.id === 'two')?.state,
      'open',
    );
  });

  it('creates achievement evidence atomically and withdraws it on explicit Undo', async () => {
    await intentions(['sync']);
    await note('read', 'sync');
    const input = {
      operationId: op(),
      expectedRevision: 1,
      title: 'Understood the race',
      actualDate: '2026-10-08',
      dayNoteId: 'read',
    };
    const achieved = await alice.achieveOutcome('sync', input);
    assert.deepEqual(await alice.achieveOutcome('sync', input), achieved);
    let result = await alice.getWeek(week);
    assert.equal(result.outcomes[0].state, 'achieved');
    assert.equal(result.dayNotes[0].state, 'fulfilled');
    assert.equal(result.records.length, 1);
    await alice.resolveOutcome('sync', {
      operationId: op(),
      expectedRevision: 2,
      action: 'reopen',
    });
    result = await alice.getWeek(week);
    assert.equal(result.outcomes[0].state, 'intended');
    assert.equal(result.dayNotes[0].state, 'open');
    assert.ok(result.records[0].withdrawnAt);
    assert.deepEqual(
      result.week.originals,
      (await alice.getWeek(week)).week.originals,
    );
    await assert.rejects(
      alice.createRecord({
        operationId: op(),
        id: 'forged',
        kind: 'achievement',
        title: 'Fake achievement',
        actualDate: '2026-10-08',
      }),
      isStatus(400),
    );
  });

  it('can withdraw achievement through the record correction endpoint without leaving an achieved outcome', async () => {
    await intentions(['sync']);
    const achieved = await alice.achieveOutcome('sync', {
      operationId: op(),
      expectedRevision: 1,
      title: 'Done',
      actualDate: '2026-10-08',
    });
    await alice.patchRecord(achieved.id, {
      operationId: op(),
      expectedRevision: 1,
      withdrawn: true,
    });
    assert.equal((await alice.getWeek(week)).outcomes[0].state, 'intended');
    await assert.rejects(
      alice.patchRecord(achieved.id, {
        operationId: op(),
        expectedRevision: 2,
        outcomeId: null,
      }),
      isStatus(400),
    );
  });

  it('shows late evidence by actual date and in the source week, without making it a later intention', async () => {
    await intentions(['sync']);
    await record('late', 'progress', 'sync', null, '2026-11-02');
    assert.equal((await alice.getWeek(week)).records[0].id, 'late');
    const november = await alice.getMonth('2026-11');
    assert.equal(november.records[0].id, 'late');
    assert.equal(
      monthlyRollup('2026-11', {
        outcomes: november.outcomes,
        dayNotes: november.originalDayNotes,
        records: november.records,
      }).outcomes.length,
      0,
    );
    const novemberWeek = await alice.getWeek('2026-11-02');
    assert.equal(novemberWeek.outcomes.length, 0);
    assert.equal(novemberWeek.records[0].id, 'late');
    await record('unexpected', 'accomplishment');
    assert.equal(
      (await alice.getWeek(week)).records.some(
        (item) => item.id === 'unexpected' && !item.outcomeId,
      ),
      true,
    );
  });
});

describe('carry, lineage, and explicit decisions', () => {
  it('moves within a week, carries across weeks once, and preserves the whole lineage', async () => {
    const original = await note();
    const moved = await alice.resolveDayNote(original.id, {
      operationId: op(),
      expectedRevision: 1,
      action: 'carry',
      targetDate: '2026-10-09',
    });
    assert.equal(moved.successor, null);
    assert.equal(moved.source.date, '2026-10-09');
    assert.equal(moved.source.originalDate, '2026-10-06');
    const input = {
      operationId: op(),
      expectedRevision: 2,
      action: 'carry',
      targetDate: '2026-10-14',
    };
    const carried = await alice.resolveDayNote(original.id, input);
    assert.ok(carried.successor);
    assert.equal(carried.source.state, 'carried');
    assert.equal(carried.successor.sourceId, original.id);
    assert.equal(carried.successor.lineageId, original.id);
    assert.deepEqual(await alice.resolveDayNote(original.id, input), carried);
    await assert.rejects(
      alice.resolveDayNote(original.id, { ...input, operationId: op() }),
      isStatus(409),
    );
    assert.equal((await alice.getWeek('2026-10-12')).dayNotes.length, 1);
    const next = await alice.resolveDayNote(carried.successor.id, {
      operationId: op(),
      expectedRevision: 1,
      action: 'carry',
      targetDate: '2026-11-03',
    });
    assert.equal(next.successor?.lineageId, original.id);
    assert.equal(next.successor?.sourceId, carried.successor.id);
    assert.equal(
      (await alice.getWeek(week)).dayNotes[0].originalTitle,
      original.title,
    );
  });

  it('carries only selected open notes and keeps completed evidence in the original week', async () => {
    await intentions(['sync']);
    await note('selected', 'sync');
    await note('left', 'sync');
    await note('done', 'sync');
    await record('completed', 'accomplishment', 'sync', 'done');
    const input = {
      operationId: op(),
      expectedRevision: 1,
      action: 'carry',
      targetWeek: '2026-10-12',
      notes: [{ id: 'selected', expectedRevision: 1, date: '2026-10-13' }],
    };
    const carried = await alice.resolveOutcome('sync', input);
    assert.ok(carried.successor);
    assert.equal(carried.source.state, 'carried');
    assert.equal(carried.carriedNotes.length, 1);
    assert.equal(carried.carriedNotes[0].outcomeId, carried.successor.id);
    assert.deepEqual(await alice.resolveOutcome('sync', input), carried);
    const source = await alice.getWeek(week);
    assert.equal(
      source.dayNotes.find((item) => item.id === 'left')?.state,
      'open',
    );
    assert.equal(
      source.dayNotes.find((item) => item.id === 'done')?.state,
      'fulfilled',
    );
    const target = await alice.getWeek('2026-10-12');
    assert.equal(target.outcomes.length, 1);
    assert.equal(target.dayNotes.length, 1);
    assert.equal(target.records.length, 0);
    assert.equal(target.week.intentionsSetAt, null);
  });

  it('captures carried intentions as Added later in an already committed target week', async () => {
    await intentions(['sync']);
    await intentions(['target'], true, '2026-10-12');
    const carried = await alice.resolveOutcome('sync', {
      operationId: op(),
      expectedRevision: 1,
      action: 'carry',
      targetWeek: '2026-10-12',
    });
    assert.ok(carried.successor);
    const target = await alice.getWeek('2026-10-12');
    assert.equal(target.week.originals[carried.successor.id].addedLater, true);
    assert.equal(
      target.week.originals[carried.successor.id].title,
      'Intention sync',
    );
    assert.equal(target.week.originals.target.addedLater, false);
  });

  it('drops and reopens entries deliberately, and prevents historical carries from being undone', async () => {
    await intentions(['sync']);
    await note();
    await alice.resolveOutcome('sync', {
      operationId: op(),
      expectedRevision: 1,
      action: 'drop',
    });
    await alice.resolveOutcome('sync', {
      operationId: op(),
      expectedRevision: 2,
      action: 'reopen',
    });
    assert.equal((await alice.getWeek(week)).outcomes[0].state, 'intended');
    await alice.resolveDayNote('read', {
      operationId: op(),
      expectedRevision: 1,
      action: 'drop',
    });
    await record('late-work', 'accomplishment', null, 'read');
    const reopened = await alice.resolveDayNote('read', {
      operationId: op(),
      expectedRevision: 2,
      action: 'reopen',
    });
    assert.equal(reopened.source.state, 'fulfilled');
    assert.equal(
      reopened.source.revision,
      (await alice.getWeek(week)).dayNotes[0].revision,
    );
    await alice.resolveOutcome('sync', {
      operationId: op(),
      expectedRevision: 3,
      action: 'carry',
      targetWeek: '2026-10-12',
    });
    await assert.rejects(
      alice.resolveOutcome('sync', {
        operationId: op(),
        expectedRevision: 4,
        action: 'reopen',
      }),
      isStatus(409),
    );
  });
});

describe('owner boundaries, retries, and atomic conflict handling', () => {
  it('rejects cross-owner references and owner overrides on every write', async () => {
    await intentions(['sync']);
    await note('read', 'sync');
    await record('evidence', 'progress', 'sync');
    await assert.rejects(
      bob.createDayNote({
        operationId: op(),
        id: 'bobs-note',
        weekStart: week,
        title: 'Read',
        date: '2026-10-07',
        outcomeId: 'sync',
      }),
      isStatus(404),
    );
    await assert.rejects(
      bob.createRecord({
        operationId: op(),
        id: 'bobs-record',
        kind: 'progress',
        title: 'Read',
        actualDate: '2026-10-07',
        dayNoteId: 'read',
      }),
      isStatus(404),
    );
    await assert.rejects(
      bob.patchRecord('evidence', {
        operationId: op(),
        expectedRevision: 1,
        title: 'Changed',
      }),
      isStatus(404),
    );
    await assert.rejects(
      bob.achieveOutcome('sync', {
        operationId: op(),
        expectedRevision: 1,
        title: 'Done',
        actualDate: '2026-10-07',
      }),
      isStatus(404),
    );
    await assert.rejects(
      bob.resolveDayNote('read', {
        operationId: op(),
        expectedRevision: 1,
        action: 'drop',
      }),
      isStatus(404),
    );
    await assert.rejects(
      bob.resolveOutcome('sync', {
        operationId: op(),
        expectedRevision: 1,
        action: 'drop',
      }),
      isStatus(404),
    );
    await assert.rejects(
      alice.createRecord({
        operationId: op(),
        id: 'bad-owner',
        userId: 'bob',
        kind: 'progress',
        title: 'Read',
        actualDate: '2026-10-07',
      }),
      isStatus(400),
    );
    assert.equal((await bob.getWeek(week)).records.length, 0);
  });

  it('returns the first operation result after edits and rejects a reused ID with a different payload', async () => {
    const input = {
      operationId: op(),
      id: 'read',
      weekStart: week,
      title: 'Initial title',
      date: '2026-10-06',
    };
    const created = await alice.createDayNote(input);
    await alice.patchDayNote('read', {
      operationId: op(),
      expectedRevision: 1,
      title: 'Updated title',
    });
    assert.deepEqual(await alice.createDayNote(input), created);
    await assert.rejects(
      alice.createDayNote({ ...input, title: 'Different operation' }),
      isStatus(409),
    );
    assert.equal(
      (await alice.getWeek(week)).dayNotes[0].title,
      'Updated title',
    );
    assert.equal((await alice.getWeek(week)).dayNotes.length, 1);
  });

  it('rejects a failed in-transaction precondition before either side of a carry can persist', async () => {
    await intentions(['sync']);
    fixture.binding.beforeBatch = () =>
      fixture.database
        .prepare(
          'UPDATE journal_outcomes SET revision = revision + 1 WHERE id = ?',
        )
        .run('sync');
    const input = {
      operationId: op(),
      expectedRevision: 1,
      action: 'carry',
      targetWeek: '2026-10-12',
    };
    await assert.rejects(alice.resolveOutcome('sync', input), isStatus(409));
    assert.equal((await alice.getWeek(week)).outcomes[0].state, 'intended');
    assert.equal((await alice.getWeek('2026-10-12')).outcomes.length, 0);
    assert.equal(
      fixture.database
        .prepare(
          'SELECT count(*) AS n FROM journal_operations WHERE operation_id = ?',
        )
        .get(input.operationId)?.n,
      0,
    );
  });

  it('rolls back achievements, carry successors, and original capture on a mid-batch failure', async () => {
    await intentions(['sync']);
    const achieved = {
      operationId: op(),
      expectedRevision: 1,
      title: 'Done',
      actualDate: '2026-10-07',
    };
    fixture.binding.failAt = 2;
    await assert.rejects(
      alice.achieveOutcome('sync', achieved),
      /Simulated D1 transaction failure/,
    );
    assert.equal((await alice.getWeek(week)).records.length, 0);
    assert.equal((await alice.getWeek(week)).outcomes[0].state, 'intended');
    const carry = {
      operationId: op(),
      expectedRevision: 1,
      action: 'carry',
      targetWeek: '2026-10-12',
    };
    await assert.rejects(
      alice.resolveOutcome('sync', carry),
      /Simulated D1 transaction failure/,
    );
    assert.equal((await alice.getWeek('2026-10-12')).outcomes.length, 0);
    fixture.binding.failAt = null;
    await alice.achieveOutcome('sync', achieved);
    assert.equal((await alice.getWeek(week)).records.length, 1);
  });

  it('rolls back record relinking and both dispositions if a later write fails', async () => {
    await note('one');
    await note('two');
    await record('evidence', 'accomplishment', null, 'one');
    fixture.binding.failAt = 3;
    await assert.rejects(
      alice.patchRecord('evidence', {
        operationId: op(),
        expectedRevision: 1,
        dayNoteId: 'two',
      }),
      /Simulated D1 transaction failure/,
    );
    const result = await alice.getWeek(week);
    assert.equal(result.records[0].dayNoteId, 'one');
    assert.equal(
      result.dayNotes.find((item) => item.id === 'one')?.state,
      'fulfilled',
    );
    assert.equal(
      result.dayNotes.find((item) => item.id === 'two')?.state,
      'open',
    );
  });

  it('allows only one competing achievement or carry and lets an unrelated save succeed', async () => {
    await intentions(['sync', 'demo']);
    const results = await Promise.allSettled([
      alice.achieveOutcome('sync', {
        operationId: op(),
        expectedRevision: 1,
        title: 'Done',
        actualDate: '2026-10-07',
      }),
      alice.resolveOutcome('sync', {
        operationId: op(),
        expectedRevision: 1,
        action: 'carry',
        targetWeek: '2026-10-12',
      }),
      record('independent', 'accomplishment'),
    ]);
    assert.equal(
      results.filter((item) => item.status === 'fulfilled').length,
      2,
    );
    const rejected = results.find((item) => item.status === 'rejected');
    assert.ok(
      rejected &&
        rejected.status === 'rejected' &&
        isStatus(409)(rejected.reason),
    );
    const result = await alice.getWeek(week);
    const state = result.outcomes.find((item) => item.id === 'sync')?.state;
    assert.ok(state === 'achieved' || state === 'carried');
    assert.equal(
      result.records.some((item) => item.id === 'independent'),
      true,
    );
  });

  it('preserves original monthly focus from the first nonempty save', async () => {
    await alice.patchMonth('2026-10', {
      operationId: op(),
      expectedRevision: 0,
      focus: '',
    });
    await alice.patchMonth('2026-10', {
      operationId: op(),
      expectedRevision: 1,
      focus: 'Make a useful demo',
    });
    const result = await alice.patchMonth('2026-10', {
      operationId: op(),
      expectedRevision: 2,
      focus: 'Polish the demo',
    });
    assert.equal(result.originalFocus, 'Make a useful demo');
    assert.equal(result.focus, 'Polish the demo');
    assert.equal((await bob.getMonth('2026-10')).focus, null);
    await assert.rejects(
      alice.patchMonth('2026-10', {
        operationId: op(),
        expectedRevision: 1,
        focus: 'Stale',
      }),
      isStatus(409),
    );
  });
});

describe('frozen reviews, curiosity, and selected task inclusion', () => {
  it('saves draft reflections but requires explicit commitment and unfinished decisions to close', async () => {
    await intentions(['sync'], false);
    const draft = await alice.saveReview({
      operationId: op(),
      expectedRevision: 0,
      periodType: 'week',
      periodStart: week,
      status: 'draft',
      progressed: 'Found the cause',
    });
    assert.equal(draft.snapshot.draftIds[0], 'sync');
    await assert.rejects(
      alice.saveReview({
        operationId: op(),
        expectedRevision: 1,
        periodType: 'week',
        periodStart: week,
        status: 'closed',
      }),
      isStatus(409),
    );
    await alice.saveIntentions(week, {
      operationId: op(),
      expectedRevision: 1,
      setIntentions: true,
      outcomes: [],
    });
    await assert.rejects(
      alice.saveReview({
        operationId: op(),
        expectedRevision: 1,
        periodType: 'week',
        periodStart: week,
        status: 'closed',
      }),
      isStatus(409),
    );
    await alice.resolveOutcome('sync', {
      operationId: op(),
      expectedRevision: 1,
      action: 'drop',
    });
    const closed = await alice.saveReview({
      operationId: op(),
      expectedRevision: 1,
      periodType: 'week',
      periodStart: week,
      status: 'closed',
      change: 'Smaller scope',
    });
    assert.equal(closed.revision, 2);
    assert.equal(closed.snapshot.originals.sync.title, 'Intention sync');
    assert.equal(closed.snapshot.outcomes[0].state, 'dropped');
    assert.equal((await bob.getReviews('week', week)).revisions.length, 0);
  });

  it('keeps old snapshots after evidence corrections, source deletion, and explicit revision', async () => {
    await intentions(['sync']);
    await note('read', 'sync');
    await record('work', 'progress', 'sync', 'read');
    const first = await alice.saveReview({
      operationId: op(),
      expectedRevision: 0,
      periodType: 'week',
      periodStart: week,
      status: 'draft',
    });
    await alice.patchRecord('work', {
      operationId: op(),
      expectedRevision: 1,
      title: 'Corrected evidence',
      dayNoteId: null,
      outcomeId: null,
    });
    let history = await alice.getReviews('week', week);
    assert.equal(history.newChanges, true);
    assert.deepEqual(history.revisions[0].snapshot, first.snapshot);
    fixture.database
      .prepare('DELETE FROM journal_day_notes WHERE id = ?')
      .run('read');
    fixture.database
      .prepare('DELETE FROM journal_outcomes WHERE id = ?')
      .run('sync');
    history = await alice.getReviews('week', week);
    assert.equal(
      history.revisions[0].snapshot.dayNotes[0].originalTitle,
      'Read about sync',
    );
    assert.equal(
      history.revisions[0].snapshot.records[0].title,
      'Recorded work',
    );
    const revised = await alice.saveReview({
      operationId: op(),
      expectedRevision: 1,
      revise: true,
      periodType: 'week',
      periodStart: week,
      status: 'closed',
    });
    assert.equal(revised.revision, 2);
    history = await alice.getReviews('week', week);
    assert.equal(history.revisions.length, 2);
    assert.deepEqual(history.revisions[1].snapshot, first.snapshot);
    await assert.rejects(
      alice.saveReview({
        operationId: op(),
        expectedRevision: 2,
        periodType: 'week',
        periodStart: week,
        status: 'closed',
      }),
      isStatus(409),
    );
  });

  it('rejects a concurrent snapshot save instead of omitting newly persisted evidence', async () => {
    await intentions(['sync']);
    fixture.binding.beforeBatch = () =>
      fixture.database
        .prepare('INSERT INTO journal_operations VALUES (?, ?, ?, ?, ?, ?)')
        .run(
          'alice',
          'competing-save',
          'record',
          '{}',
          '{}',
          '2026-10-08T00:00:00Z',
        );
    await assert.rejects(
      alice.saveReview({
        operationId: op(),
        expectedRevision: 0,
        periodType: 'week',
        periodStart: week,
        status: 'draft',
      }),
      isStatus(409),
    );
    assert.equal((await alice.getReviews('week', week)).revisions.length, 0);
  });

  it('rejects legacy note changes while materializing a frozen review', async () => {
    fixture.binding.beforeBatch = () =>
      fixture.database
        .prepare(
          'INSERT INTO weekly_notes (user_id, week_start, plan, review, updated_at) VALUES (?, ?, ?, ?, ?)',
        )
        .run(
          'alice',
          week,
          'Concurrent earlier plan',
          '',
          '2026-10-08T00:00:00Z',
        );
    await assert.rejects(
      alice.saveReview({
        operationId: op(),
        expectedRevision: 0,
        periodType: 'week',
        periodStart: week,
        status: 'draft',
      }),
      isStatus(409),
    );
    assert.equal((await alice.getReviews('week', week)).revisions.length, 0);
  });

  it('respects D1 parameter limits for a full intention edit, many planned notes, and 100 selected imports', async () => {
    await intentions(
      Array.from({ length: 50 }, (_, index) => `intention-${index}`),
    );
    const current = await alice.getWeek(week);
    await alice.saveIntentions(week, {
      operationId: op(),
      expectedRevision: current.week.revision,
      setIntentions: false,
      outcomes: current.outcomes.map((row) => ({
        id: row.id,
        title: row.title + ' revised',
        note: row.note,
        position: row.position,
        expectedRevision: row.revision,
      })),
    });
    for (let index = 0; index < 105; index++) await note(`note-${index}`);
    assert.equal((await alice.getWeek(week)).dayNotes.length, 105);
    const ids = Array.from({ length: 100 }, (_, index) => `completed-${index}`);
    for (const id of ids)
      fixture.database
        .prepare(
          'INSERT INTO tasks (id, user_id, title, completed_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
        )
        .run(
          id,
          'alice',
          'Completed ' + id,
          '2026-10-07T09:00:00Z',
          '2026-10-07T09:00:00Z',
          '2026-10-07T09:00:00Z',
        );
    assert.equal(
      (await alice.importTasks({ operationId: op(), taskIds: ids })).length,
      100,
    );
    assert.equal(
      (await alice.importTasks({ operationId: op(), taskIds: ids })).length,
      100,
    );
    assert.equal((await alice.getWeek(week)).records.length, 100);
  });

  it('does not force a valid month-end move into another carry decision when closing a month', async () => {
    await alice.createDayNote({
      operationId: op(),
      id: 'year-end',
      weekStart: '2026-12-28',
      title: 'Demo',
      date: '2026-12-31',
    });
    await alice.patchDayNote('year-end', {
      operationId: op(),
      expectedRevision: 1,
      date: '2027-01-01',
    });
    const review = await alice.saveReview({
      operationId: op(),
      expectedRevision: 0,
      periodType: 'month',
      periodStart: '2026-12',
      status: 'closed',
    });
    assert.equal(review.snapshot.dayNotes[0].originalDate, '2026-12-31');
    assert.equal(review.snapshot.dayNotes[0].date, '2027-01-01');
    assert.equal(review.snapshot.dayNotes[0].state, 'open');
    assert.equal(
      (await alice.getReviews('month', '2027-01')).live.dayNotes.length,
      0,
    );
  });

  it('copies selected task labels and India-local completion dates only once and survives task deletion', async () => {
    fixture.database
      .prepare(
        'INSERT INTO tasks (id, user_id, title, notes, completed_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      )
      .run(
        'completed-task',
        'alice',
        'Shipped the demo',
        'Copied context',
        '2026-10-31T20:00:00Z',
        '2026-10-01T00:00:00Z',
        '2026-10-31T20:00:00Z',
      );
    const result = await alice.importTasks({
      operationId: op(),
      taskIds: ['completed-task'],
    });
    assert.equal(result[0].title, 'Shipped the demo');
    assert.equal(result[0].actualDate, '2026-11-01');
    assert.equal(result[0].detail, 'Copied context');
    assert.equal(result[0].kind, 'accomplishment');
    assert.equal(result[0].outcomeId, null);
    const second = await alice.importTasks({
      operationId: op(),
      taskIds: ['completed-task'],
    });
    assert.equal(second[0].id, result[0].id);
    fixture.database
      .prepare('UPDATE tasks SET title = ? WHERE id = ?')
      .run('Renamed task', 'completed-task');
    fixture.database
      .prepare('DELETE FROM tasks WHERE id = ?')
      .run('completed-task');
    const november = await alice.getMonth('2026-11');
    assert.equal(november.records.length, 1);
    assert.equal(november.records[0].title, 'Shipped the demo');
    assert.equal(november.records[0].sourceTaskId, null);
    assert.equal(
      (
        await alice.importTasks({
          operationId: op(),
          taskIds: ['completed-task'],
        })
      )[0].id,
      result[0].id,
    );
    await assert.rejects(
      bob.importTasks({ operationId: op(), taskIds: ['completed-task'] }),
      isStatus(404),
    );
  });

  it('keeps curiosity unscheduled, allows deliberate reuse, and preserves copied history after archive/deletion', async () => {
    const question = await alice.createCuriosity({
      operationId: op(),
      id: 'question',
      question: 'Can sync work offline?',
      note: 'Try local models',
    });
    assert.equal((await alice.getWeek(week)).outcomes.length, 0);
    const input = {
      operationId: op(),
      expectedRevision: question.revision,
      targetWeek: week,
    };
    const outcome = await alice.useCuriosity(question.id, input);
    assert.deepEqual(await alice.useCuriosity(question.id, input), outcome);
    assert.equal((await alice.getWeek(week)).week.intentionsSetAt, null);
    assert.equal((await alice.listCuriosity())[0].lastWeek, week);
    const reused = await alice.useCuriosity(question.id, {
      ...input,
      operationId: op(),
      targetWeek: '2026-10-12',
    });
    assert.notEqual(reused.id, outcome.id);
    await alice.saveReview({
      operationId: op(),
      expectedRevision: 0,
      periodType: 'week',
      periodStart: week,
      status: 'draft',
    });
    await alice.patchCuriosity(question.id, {
      operationId: op(),
      expectedRevision: 1,
      archived: true,
    });
    assert.equal((await alice.listCuriosity()).length, 0);
    assert.equal((await alice.listCuriosity(true)).length, 1);
    await assert.rejects(
      alice.useCuriosity(question.id, {
        operationId: op(),
        expectedRevision: 2,
        targetWeek: week,
      }),
      isStatus(409),
    );
    fixture.database
      .prepare('DELETE FROM curiosity_items WHERE id = ?')
      .run(question.id);
    assert.equal(
      (await alice.getWeek(week)).outcomes[0].sourceCuriosityId,
      null,
    );
    assert.equal(
      (await alice.getWeek(week)).outcomes[0].sourceQuestion,
      'Can sync work offline?',
    );
    assert.equal(
      (await alice.getReviews('week', week)).revisions[0].snapshot.outcomes[0]
        .sourceQuestion,
      'Can sync work offline?',
    );
  });
});
