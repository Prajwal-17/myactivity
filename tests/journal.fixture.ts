import { createDatabase, addUser } from './d1';
import { JournalRepository } from '../src/features/journal/server/repository';
import { ApiError } from '../src/app/api/_lib/http';
import {
  findWeeklyNote,
  updateWeeklyNote,
  listTasks,
  listProjects,
} from '../src/app/api/_lib/resources';

// Every intercepted browser request uses a disposable migrated D1 fixture.
// This exercises the actual repository instead of duplicating journal writes.
export async function createJournalFixture() {
  const fixture = await createDatabase();
  addUser(fixture.database, 'journal-owner', 'journal@example.test');
  addUser(fixture.database, 'other-owner', 'other@example.test');
  let owner: string | null = 'journal-owner';
  const writes: { path: string; body: Record<string, unknown> }[] = [];
  let failure: { path: string; afterCommit: boolean; method?: string } | null =
    null;
  fixture.database
    .prepare(
      'INSERT INTO tasks (id, user_id, title, notes, completed_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    )
    .run(
      'completed-demo',
      'journal-owner',
      'Shipped the existing task',
      'Context copied from tasks',
      '2026-10-06T20:00:00Z',
      '2026-10-05T00:00:00Z',
      '2026-10-06T20:00:00Z',
    );
  fixture.database
    .prepare(
      'INSERT INTO tasks (id, user_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
    )
    .run(
      'unfinished',
      'journal-owner',
      'Still a task',
      '2026-10-05T00:00:00Z',
      '2026-10-05T00:00:00Z',
    );
  return {
    ...fixture,
    writes,
    setOwner(next: string | null) {
      owner = next;
    },
    failNext(path: string, afterCommit = false, method?: string) {
      failure = { path, afterCommit, method };
    },
    repo() {
      return new JournalRepository(fixture.db, owner ?? 'journal-owner');
    },
    async request(
      method: string,
      address: string,
      body: Record<string, unknown> = {},
    ) {
      const url = new URL(address);
      const path = url.pathname;
      const fail =
        failure?.path === path && (!failure.method || failure.method === method)
          ? failure
          : null;
      if (fail) failure = null;
      if (!['GET', 'HEAD'].includes(method)) writes.push({ path, body });
      if (fail && !fail.afterCommit)
        return { status: 503, json: { error: 'Simulated connection failure' } };
      try {
        if (!owner) throw new ApiError(401, 'Sign in to continue.');
        const repo = new JournalRepository(fixture.db, owner);
        let json: unknown;
        if (path === '/api/me')
          json = {
            user: {
              id: owner,
              email:
                owner === 'journal-owner'
                  ? 'journal@example.test'
                  : 'other@example.test',
              name: 'Journal fixture',
            },
          };
        else if (path === '/api/projects')
          json = { projects: await listProjects(fixture.db, owner) };
        else if (path === '/api/tasks')
          json = {
            tasks: await listTasks(fixture.db, owner, null),
            hasAttachments: {},
          };
        else if (path.startsWith('/api/weeks/')) {
          const start = path.split('/').at(-1)!;
          json = {
            weeklyNote:
              method === 'PATCH'
                ? await updateWeeklyNote(fixture.db, owner, start, body)
                : await findWeeklyNote(fixture.db, owner, start),
          };
        } else if (path === '/api/auth/sign-out') {
          owner = null;
          json = { success: true };
        } else if (path === '/api/journal/month')
          json = await repo.getMonth(url.searchParams.get('month')!);
        else if (/\/weeks\/.+\/intentions$/.test(path))
          json = await repo.saveIntentions(path.split('/')[4], body);
        else if (path.startsWith('/api/journal/weeks/'))
          json = await repo.getWeek(path.split('/')[4]);
        else if (path.startsWith('/api/journal/months/'))
          json = await repo.patchMonth(path.split('/')[4], body);
        else if (path === '/api/journal/day-notes')
          json = await repo.createDayNote(body);
        else if (/\/day-notes\/.+\/resolve$/.test(path))
          json = await repo.resolveDayNote(path.split('/')[4], body);
        else if (path.startsWith('/api/journal/day-notes/'))
          json = await repo.patchDayNote(path.split('/')[4], body);
        else if (path === '/api/journal/records/import')
          json = await repo.importTasks(body);
        else if (path === '/api/journal/records')
          json = await repo.createRecord(body);
        else if (path.startsWith('/api/journal/records/'))
          json = await repo.patchRecord(path.split('/')[4], body);
        else if (/\/outcomes\/.+\/achieve$/.test(path))
          json = await repo.achieveOutcome(path.split('/')[4], body);
        else if (/\/outcomes\/.+\/resolve$/.test(path))
          json = await repo.resolveOutcome(path.split('/')[4], body);
        else if (path === '/api/journal/reviews')
          json =
            method === 'POST'
              ? await repo.saveReview(body)
              : await repo.getReviews(
                  url.searchParams.get('type')!,
                  url.searchParams.get('start')!,
                );
        else if (path === '/api/journal/curiosity')
          json =
            method === 'POST'
              ? await repo.createCuriosity(body)
              : await repo.listCuriosity(
                  url.searchParams.get('archived') === 'true',
                );
        else if (/\/curiosity\/.+\/use$/.test(path))
          json = await repo.useCuriosity(path.split('/')[4], body);
        else if (path.startsWith('/api/journal/curiosity/'))
          json = await repo.patchCuriosity(path.split('/')[4], body);
        else
          throw new ApiError(
            404,
            'Unhandled fixture request: ' + method + ' ' + path,
          );
        return fail
          ? {
              status: 503,
              json: { error: 'Simulated lost response after commit' },
            }
          : { status: 200, json };
      } catch (error) {
        return {
          status: error instanceof ApiError ? error.status : 500,
          json: {
            error: error instanceof Error ? error.message : 'Fixture failure',
          },
        };
      }
    },
  };
}
