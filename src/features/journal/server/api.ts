import { env } from 'cloudflare:workers';
import { getDb } from '@/db';
import { identity, route } from '@/src/app/api/_lib/api';
import { readJson } from '@/src/app/api/_lib/http';
import { JournalRepository } from './repository';

export type JournalIdParams = { params: Promise<{ id: string }> };
export type JournalWeekParams = { params: Promise<{ weekStart: string }> };
export type JournalMonthParams = { params: Promise<{ month: string }> };

export function journalRead(
  request: Request,
  action: (journal: JournalRepository) => Promise<unknown>,
) {
  return route(request, async () => {
    const user = await identity(request);
    return Response.json(
      await action(new JournalRepository(getDb(env.DB), user.id)),
    );
  });
}

export function journalWrite(
  request: Request,
  action: (journal: JournalRepository, data: unknown) => Promise<unknown>,
) {
  return journalRead(request, async (journal) =>
    action(journal, await readJson(request)),
  );
}
