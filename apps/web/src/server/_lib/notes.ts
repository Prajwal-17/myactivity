import { and, desc, eq, inArray } from 'drizzle-orm';
import { notes } from '@/db/schema';
import type { Database } from '@/db';
import { type Note, type NoteMutation } from '@myactivity/shared/domain';

const selection = {
  id: notes.id,
  title: notes.title,
  body: notes.body,
  revision: notes.revision,
  createdAt: notes.createdAt,
  updatedAt: notes.updatedAt,
};

export function listNotes(db: Database, owner: string, ids?: string[]) {
  if (ids?.length === 0) return Promise.resolve([]);
  return db
    .select(selection)
    .from(notes)
    .where(and(eq(notes.userId, owner), ids && inArray(notes.id, ids)))
    .orderBy(desc(notes.updatedAt), desc(notes.id))
    .all();
}

type Receipt = { hash: string; acknowledgement: string };
type WriteResult =
  | { note: Note }
  | { ok: true }
  | { conflict: Note }
  | { missing: true }
  | { reused: true };

export async function mutateNote(
  db: D1Database,
  owner: string,
  id: string,
  mutation: NoteMutation,
): Promise<WriteResult> {
  const { payload, method } = mutation;
  const { mutationId } = payload;
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(JSON.stringify([method, id, payload])),
  );
  const hash = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
  const noReceipt =
    'NOT EXISTS (SELECT 1 FROM note_receipts WHERE user_id = ? AND mutation_id = ?)';
  const now = new Date().toISOString();
  const write = (() => {
    switch (mutation.method) {
      case 'POST':
        return db
          .prepare(`
          INSERT INTO notes (id, user_id, title, body, created_at, updated_at, revision)
          SELECT ?, ?, ?, ?, ?, ?, 1 WHERE ${noReceipt}
          ON CONFLICT(user_id, id) DO NOTHING
        `)
          .bind(
            id,
            owner,
            mutation.payload.title,
            mutation.payload.body,
            now,
            now,
            owner,
            mutationId,
          );
      case 'PATCH':
        return db
          .prepare(`
          UPDATE notes SET title = coalesce(?, title), body = coalesce(?, body), updated_at = ?, revision = revision + 1
          WHERE user_id = ? AND id = ? AND revision = ? AND ${noReceipt}
        `)
          .bind(
            mutation.payload.title ?? null,
            mutation.payload.body ?? null,
            now,
            owner,
            id,
            mutation.payload.expectedRevision,
            owner,
            mutationId,
          );
      case 'DELETE':
        return db
          .prepare(`
          DELETE FROM notes WHERE user_id = ? AND id = ? AND revision = ? AND ${noReceipt}
        `)
          .bind(
            owner,
            id,
            mutation.payload.expectedRevision,
            owner,
            mutationId,
          );
    }
  })();
  const receipt =
    method === 'DELETE'
      ? db
          .prepare(`
      INSERT INTO note_receipts(user_id, mutation_id, hash, acknowledgement)
      SELECT ?, ?, ?, '{"ok":true}' WHERE changes() = 1
    `)
          .bind(owner, mutationId, hash)
      : db
          .prepare(`
      INSERT INTO note_receipts(user_id, mutation_id, hash, acknowledgement)
      SELECT ?, ?, ?, json_object('note', json_object(
        'id', id, 'title', title, 'body', body, 'createdAt', created_at, 'updatedAt', updated_at, 'revision', revision
      )) FROM notes WHERE user_id = ? AND id = ? AND changes() = 1
    `)
          .bind(owner, mutationId, hash, owner, id);
  const [, , , receiptRows, currentRows] = await db.batch([
    write,
    receipt,
    db
      .prepare(`
      INSERT INTO workspace_changes(user_id, entity, row_id)
      SELECT ?, 'note', ? WHERE changes() = 1
    `)
      .bind(owner, id),
    db
      .prepare(
        'SELECT hash, acknowledgement FROM note_receipts WHERE user_id = ? AND mutation_id = ?',
      )
      .bind(owner, mutationId),
    db
      .prepare(
        'SELECT id, title, body, revision, created_at AS createdAt, updated_at AS updatedAt FROM notes WHERE user_id = ? AND id = ?',
      )
      .bind(owner, id),
  ]);
  const stored = receiptRows.results[0] as Receipt | undefined;
  if (stored)
    return stored.hash === hash
      ? JSON.parse(stored.acknowledgement)
      : { reused: true };
  const current = currentRows.results[0] as Note | undefined;
  return current ? { conflict: current } : { missing: true };
}
