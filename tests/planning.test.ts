import { fixture } from './helpers/planning-db';
import { describe, expect, it, vi } from 'vitest';
import * as planning from '../src/app/api/_lib/planning';
import {
  createPlanSchema,
  dateSchema,
  monthWindow,
  normalizeRange,
  rangeOf,
  rowSegments,
  type PlanningItem,
} from '../src/features/planning/domain';

const input = (overrides = {}) => ({
  operationId: crypto.randomUUID(),
  title: 'Explore sync',
  kind: 'work',
  anchorKind: 'dates',
  start: '2026-10-06',
  end: '2026-10-08',
  ...overrides,
});
const move = (revision: number, overrides = {}) => ({
  operationId: crypto.randomUUID(),
  expectedRevision: revision,
  action: 'move',
  anchorKind: 'dates',
  start: '2026-10-13',
  end: '2026-10-15',
  ...overrides,
});

describe('calendar planning domain and history', () => {
  it('claims identical concurrent focus and review operations exactly once', async () => {
    const { database, db } = fixture();
    try {
      const focus = {
        operationId: 'same-focus',
        expectedRevision: 0,
        focus: 'A useful demo',
      };
      await Promise.all([
        planning.saveFocus(db, 'alice', '2026-10', focus),
        planning.saveFocus(db, 'alice', '2026-10', focus),
      ]);
      expect((await planning.findMonth(db, 'alice', '2026-10')).revision).toBe(
        1,
      );
      const review = {
        operationId: 'same-review',
        periodType: 'week',
        periodStart: '2026-10-05',
        expectedRevision: 0,
        status: 'draft',
        progressed: '',
        didNot: '',
        change: '',
      };
      const [a, b] = await Promise.all([
        planning.saveReview(db, 'alice', review),
        planning.saveReview(db, 'alice', review),
      ]);
      expect(a.id).toBe(b.id);
      expect(
        await planning.listReviews(db, 'alice', 'week', '2026-10-05'),
      ).toHaveLength(1);
      const competing = await Promise.allSettled([
        planning.saveReview(db, 'alice', {
          ...review,
          operationId: 'compete-a',
          expectedRevision: 1,
        }),
        planning.saveReview(db, 'alice', {
          ...review,
          operationId: 'compete-b',
          expectedRevision: 1,
        }),
      ]);
      expect(competing.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      expect(
        await planning.listReviews(db, 'alice', 'week', '2026-10-05'),
      ).toHaveLength(2);
    } finally {
      database.close();
    }
  });
  it('validates actual dates, whole weeks and semantic ranges', () => {
    expect(dateSchema.safeParse('2028-02-29').success).toBe(true);
    expect(dateSchema.safeParse('2026-02-29').success).toBe(false);
    expect(dateSchema.safeParse('2026-04-31').success).toBe(false);
    expect(normalizeRange('2026-10-08', '2026-10-06')).toEqual({
      anchorKind: 'dates',
      start: '2026-10-06',
      end: '2026-10-08',
    });
    expect(normalizeRange('2026-10-12', '2026-10-05', 'weeks')).toEqual({
      anchorKind: 'weeks',
      start: '2026-10-05',
      end: '2026-10-18',
    });
    expect(monthWindow('2027-01').start).toBe('2026-12-28');
    expect(
      createPlanSchema.safeParse(input({ anchorKind: 'weeks' })).success,
    ).toBe(false);
    expect(
      createPlanSchema.safeParse(
        input({ userId: 'bob', originalTitle: 'Forged' }),
      ).success,
    ).toBe(false);
  });
  it('preserves first saved intent across edits, same-week moves and resizing', async () => {
    const { database, db } = fixture();
    try {
      const item = await planning.createPlan(db, 'alice', input());
      const edited = await planning.patchPlan(db, 'alice', item.id, {
        operationId: 'title',
        expectedRevision: 1,
        title: 'Understand sync',
      });
      const [moved] = await planning.movePlan(
        db,
        'alice',
        item.id,
        move(edited.revision, { start: '2026-10-07', end: '2026-10-09' }),
      );
      const [resized] = await planning.movePlan(
        db,
        'alice',
        item.id,
        move(moved.revision, {
          action: 'resize',
          start: '2026-10-07',
          end: '2026-10-25',
        }),
      );
      expect(resized.id).toBe(item.id);
      expect(resized.originalTitle).toBe('Explore sync');
      expect(rangeOf(resized, true)).toEqual({
        anchorKind: 'dates',
        start: '2026-10-06',
        end: '2026-10-08',
      });
      expect(resized.originWeekStart).toBe('2026-10-05');
      expect(
        (await planning.listPlans(db, 'alice', '2026-10-19', '2026-10-25')).map(
          (i) => i.id,
        ),
      ).toEqual([item.id]);
    } finally {
      database.close();
    }
  });
  it('atomically creates one successor and deduplicates competing move retries', async () => {
    const { database, db } = fixture();
    try {
      const item = await planning.createPlan(db, 'alice', input());
      const request = move(1, { operationId: 'repeat-move' });
      const [a, b] = await Promise.all([
        planning.movePlan(db, 'alice', item.id, request),
        planning.movePlan(db, 'alice', item.id, request),
      ]);
      expect(a[0].id).toBe(b[0].id);
      expect(a[0].carriedFromId).toBe(item.id);
      expect(a[0].lineageId).toBe(item.lineageId);
      expect((await planning.findPlan(db, 'alice', item.id)).carriedToId).toBe(
        a[0].id,
      );
      expect((await planning.findPlan(db, 'alice', item.id)).disposition).toBe(
        'rescheduled',
      );
      expect(
        database.prepare('SELECT COUNT(*) AS n FROM planning_items').get()!.n,
      ).toBe(2);
      const result = await Promise.allSettled([
        planning.movePlan(
          db,
          'alice',
          a[0].id,
          move(1, { start: '2026-10-20', end: '2026-10-22' }),
        ),
        planning.movePlan(
          db,
          'alice',
          a[0].id,
          move(1, { action: 'resize', start: '2026-10-27', end: '2026-10-30' }),
        ),
      ]);
      expect(result.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      expect(result.filter((r) => r.status === 'rejected')).toHaveLength(1);
      expect(
        database.prepare('SELECT COUNT(*) AS n FROM planning_items').get()!.n,
      ).toBe(3);
      expect(
        database
          .prepare(
            "SELECT COUNT(*) AS n FROM planning_items WHERE disposition = 'open'",
          )
          .get()!.n,
      ).toBe(1);
      await expect(
        planning.movePlan(db, 'alice', item.id, move(1)),
      ).rejects.toMatchObject({ status: 400 });
      await expect(
        planning.movePlan(db, 'alice', a[0].id, request),
      ).rejects.toMatchObject({ status: 409 });
    } finally {
      database.close();
    }
  });
  it('rejects duration changes, implicit anchor conversion and owner references', async () => {
    const { database, db } = fixture();
    try {
      const item = await planning.createPlan(db, 'alice', input());
      await expect(
        planning.movePlan(db, 'alice', item.id, move(1, { end: '2026-10-16' })),
      ).rejects.toMatchObject({ status: 400 });
      await expect(
        planning.movePlan(
          db,
          'alice',
          item.id,
          move(1, {
            anchorKind: 'weeks',
            start: '2026-10-12',
            end: '2026-10-18',
          }),
        ),
      ).rejects.toMatchObject({ status: 400 });
      await expect(planning.findPlan(db, 'bob', item.id)).rejects.toMatchObject(
        { status: 404 },
      );
      await expect(
        planning.patchPlan(db, 'bob', item.id, {
          operationId: 'bob',
          expectedRevision: 1,
          title: 'Stolen',
        }),
      ).rejects.toMatchObject({ status: 404 });
      const outcome = await planning.createPlan(
        db,
        'bob',
        input({ kind: 'outcome' }),
      );
      await expect(
        planning.createPlan(
          db,
          'alice',
          input({ parentOutcomeId: outcome.id }),
        ),
      ).rejects.toMatchObject({ status: 404 });
      expect(
        await planning.listPlans(db, 'bob', '2026-10-05', '2026-10-11'),
      ).toHaveLength(1);
    } finally {
      database.close();
    }
  });
  it('keeps actual dates independent and imports tasks once even after deletion', async () => {
    const { database, db } = fixture();
    try {
      const item = await planning.createPlan(
        db,
        'alice',
        input({ start: '2026-10-09', end: '2026-10-09' }),
      );
      const done = await planning.resolvePlan(db, 'alice', item.id, {
        operationId: 'done',
        expectedRevision: 1,
        action: 'done',
        completedOn: '2026-11-01',
      });
      expect(done.intendedStart).toBe('2026-10-09');
      expect(
        (await planning.listPlans(db, 'alice', '2026-11-01', '2026-11-30')).map(
          (i) => i.id,
        ),
      ).toContain(item.id);
      database
        .prepare(
          "INSERT INTO tasks (id,user_id,title,notes,completed_at,position,created_at,updated_at) VALUES ('task','alice','Unexpected fix','','2026-10-10T18:45:00Z',0,'x','x')",
        )
        .run();
      const [a, b] = await Promise.all([
        planning.addAccomplishment(db, 'alice', {
          operationId: 'import1',
          sourceTaskId: 'task',
        }),
        planning.addAccomplishment(db, 'alice', {
          operationId: 'import2',
          sourceTaskId: 'task',
        }),
      ]);
      expect(a.id).toBe(b.id);
      expect(a.completedOn).toBe('2026-10-11');
      expect(a.wasPlanned).toBe(false);
      expect(a.intendedStart).toBeNull();
      database.prepare("DELETE FROM tasks WHERE id = 'task'").run();
      const retained = await planning.findPlan(db, 'alice', a.id);
      expect(retained.title).toBe('Unexpected fix');
      expect(retained.sourceTaskId).toBeNull();
      expect(retained.sourceKey).toBe('task:task');
      expect(
        (
          await planning.addAccomplishment(db, 'alice', {
            operationId: 'import1',
            sourceTaskId: 'task',
          })
        ).id,
      ).toBe(a.id);
    } finally {
      database.close();
    }
  });
  it('saves stable review revisions, requires ended intentions to resolve and preserves original focus', async () => {
    const { database, db } = fixture();
    try {
      const ended = await planning.createPlan(db, 'alice', input());
      const continuing = await planning.createPlan(
        db,
        'alice',
        input({
          title: 'Long exploration',
          start: '2026-10-05',
          end: '2026-10-25',
        }),
      );
      await planning.saveFocus(db, 'alice', '2026-10', {
        operationId: 'focus1',
        expectedRevision: 0,
        focus: 'First demo',
      });
      await planning.saveFocus(db, 'alice', '2026-10', {
        operationId: 'focus2',
        expectedRevision: 1,
        focus: 'Useful demo',
      });
      expect(
        (await planning.findMonth(db, 'alice', '2026-10')).originalFocus,
      ).toBe('First demo');
      const review = {
        operationId: 'review1',
        periodType: 'week',
        periodStart: '2026-10-05',
        expectedRevision: 0,
        status: 'draft',
        progressed: 'Learned',
        didNot: '',
        change: '',
      };
      const draft = await planning.saveReview(db, 'alice', review);
      expect(draft.snapshot.items).toHaveLength(2);
      await expect(
        planning.saveReview(db, 'alice', {
          ...review,
          operationId: 'close',
          expectedRevision: 1,
          status: 'closed',
        }),
      ).rejects.toMatchObject({ status: 409 });
      await planning.resolvePlan(db, 'alice', ended.id, {
        operationId: 'drop',
        expectedRevision: 1,
        action: 'drop',
      });
      const saved = await planning.saveReview(db, 'alice', {
        ...review,
        operationId: 'close',
        expectedRevision: 1,
        status: 'closed',
      });
      expect(saved.revision).toBe(2);
      await planning.patchPlan(db, 'alice', continuing.id, {
        operationId: 'later',
        expectedRevision: 1,
        title: 'New title',
      });
      const old = await planning.listReviews(db, 'alice', 'week', '2026-10-05');
      expect(
        old[0].snapshot.items.find((i) => i.id === continuing.id)!.title,
      ).toBe('Long exploration');
      expect(
        old[1].snapshot.items.find((i) => i.id === ended.id)!.disposition,
      ).toBe('open');
      await expect(
        planning.saveReview(db, 'alice', {
          ...review,
          operationId: 'stale-review',
          expectedRevision: 1,
        }),
      ).rejects.toMatchObject({ status: 409 });
      expect(
        await planning.listReviews(db, 'bob', 'week', '2026-10-05'),
      ).toEqual([]);
    } finally {
      database.close();
    }
  });
  it('moves selected supporting work atomically and leaves completion independent', async () => {
    const { database, db } = fixture();
    try {
      const outcome = await planning.createPlan(
        db,
        'alice',
        input({
          kind: 'outcome',
          anchorKind: 'weeks',
          start: '2026-10-05',
          end: '2026-10-11',
        }),
      );
      const selected = await planning.createPlan(
        db,
        'alice',
        input({ parentOutcomeId: outcome.id }),
      );
      const left = await planning.createPlan(
        db,
        'alice',
        input({ parentOutcomeId: outcome.id }),
      );
      const completed = await planning.createPlan(
        db,
        'alice',
        input({ parentOutcomeId: outcome.id }),
      );
      await planning.resolvePlan(db, 'alice', completed.id, {
        operationId: 'complete-support',
        expectedRevision: 1,
        action: 'done',
      });
      expect(
        (await planning.findPlan(db, 'alice', outcome.id)).disposition,
      ).toBe('open');
      const [next, child] = await planning.movePlan(
        db,
        'alice',
        outcome.id,
        move(1, {
          anchorKind: 'weeks',
          start: '2026-10-12',
          end: '2026-10-18',
          supporting: [{ id: selected.id, expectedRevision: 1 }],
        }),
      );
      expect(child.parentOutcomeId).toBe(next.id);
      expect(child.intendedStart).toBe('2026-10-13');
      expect(
        (await planning.findPlan(db, 'alice', left.id)).parentOutcomeId,
      ).toBeNull();
      expect(
        (await planning.findPlan(db, 'alice', completed.id)).parentOutcomeId,
      ).toBe(outcome.id);
    } finally {
      database.close();
    }
  });
  it('curiosity remains separate until deliberate repeatable exploration', async () => {
    const { database, db } = fixture();
    try {
      const question = await planning.createCuriosity(db, 'alice', {
        operationId: 'q',
        question: 'How does sync work?',
      });
      expect(
        await planning.listPlans(db, 'alice', '2026-10-05', '2026-10-11'),
      ).toEqual([]);
      const data = { operationId: 'explore', weekStart: '2026-10-05' };
      const first = await planning.exploreCuriosity(
        db,
        'alice',
        question.id,
        data,
      );
      expect(first.kind).toBe('outcome');
      expect(first.intendedAnchorKind).toBe('weeks');
      expect(
        (await planning.exploreCuriosity(db, 'alice', question.id, data)).id,
      ).toBe(first.id);
      const again = await planning.exploreCuriosity(db, 'alice', question.id, {
        ...data,
        operationId: 'explore-again',
        weekStart: '2026-10-12',
      });
      expect(again.id).not.toBe(first.id);
      await planning.patchCuriosity(db, 'alice', question.id, {
        operationId: 'archive',
        archived: true,
      });
      expect(
        (await planning.listCuriosity(db, 'alice'))[0].latestExploredWeek,
      ).toBe('2026-10-12');
      await expect(
        planning.exploreCuriosity(db, 'bob', question.id, data),
      ).rejects.toMatchObject({ status: 404 });
    } finally {
      database.close();
    }
  });
  it('clips linked segments and assigns deterministic non-overlapping lanes', async () => {
    const { database, db } = fixture();
    try {
      const outside = await planning.createPlan(
        db,
        'alice',
        input({ start: '2026-09-01', end: '2026-11-05' }),
      );
      const same = await planning.createPlan(db, 'alice', input());
      const segments = rowSegments([same, outside], '2026-10-05', '2026-09-28');
      expect(segments[0].item.id).toBe(outside.id);
      expect(segments[0].continuesBefore).toBe(true);
      expect(segments[0].continuesAfter).toBe(true);
      expect(segments.map((s) => s.lane)).toEqual([0, 1]);
      expect(
        rowSegments([outside], '2026-09-28', '2026-09-28')[0].primary,
      ).toBe(true);
    } finally {
      database.close();
    }
  });
});

const authState = vi.hoisted(() => ({
  user: null as { id: string; email: string; emailVerified: boolean } | null,
  db: null as D1Database | null,
}));
vi.mock('cloudflare:workers', () => ({
  env: {
    OWNER_EMAILS: 'alice@example.com',
    get DB() {
      return authState.db;
    },
  },
}));
vi.mock('../src/app/api/_lib/auth', () => ({
  getAuth: () => ({
    api: { getSession: async () => ({ user: authState.user }) },
  }),
}));
describe('planning API authentication', () => {
  it('reads linked history only for the authenticated owner', async () => {
    const { database, db } = fixture();
    authState.db = db;
    authState.user = {
      id: 'alice',
      email: 'alice@example.com',
      emailVerified: true,
    };
    try {
      const own = await planning.createPlan(db, 'alice', input());
      const foreign = await planning.createPlan(db, 'bob', input());
      const { GET } = await import('../src/app/api/planning/[...path]/route');
      const read = await GET(
        new Request('https://todo.test/api/planning/items/' + own.id),
      );
      expect(read.status).toBe(200);
      expect(((await read.json()) as { item: PlanningItem }).item.id).toBe(
        own.id,
      );
      const denied = await GET(
        new Request('https://todo.test/api/planning/items/' + foreign.id),
      );
      expect(denied.status).toBe(404);
      const month = await GET(
        new Request(
          'https://todo.test/api/planning/month?month=2026-10&userId=bob',
        ),
      );
      expect(
        ((await month.json()) as { items: PlanningItem[] }).items.map(
          (i) => i.id,
        ),
      ).toEqual([own.id]);
    } finally {
      authState.user = null;
      authState.db = null;
      database.close();
    }
  });
  it('rejects signed-out reads and cross-origin writes before touching D1', async () => {
    const { GET, POST } =
      await import('../src/app/api/planning/[...path]/route');
    const read = await GET(
      new Request('https://todo.test/api/planning/month?month=2026-10'),
    );
    expect(read.status).toBe(401);
    authState.user = {
      id: 'alice',
      email: 'alice@example.com',
      emailVerified: true,
    };
    const write = await POST(
      new Request('https://todo.test/api/planning/items', {
        method: 'POST',
        headers: {
          origin: 'https://other.test',
          'content-type': 'application/json',
        },
        body: JSON.stringify(input()),
      }),
    );
    expect(write.status).toBe(403);
    authState.user = null;
  });
});
