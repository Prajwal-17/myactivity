import type { Database } from '@/db';
import { writing } from '@/db/schema';
import { and, desc, eq } from 'drizzle-orm';
import {
  writingCreateSchema,
  type WritingEntry,
} from '@myactivity/shared/domain';
import { ApiError } from '@/src/http';

const selection = {
  id: writing.id,
  content: writing.content,
  date: writing.date,
  time: writing.time,
  createdAt: writing.createdAt,
  updatedAt: writing.updatedAt,
};
const owned = (userId: string, id: string) =>
  and(eq(writing.userId, userId), eq(writing.id, id));

export async function findWriting(db: Database, userId: string, id: string) {
  return (
    (await db.select(selection).from(writing).where(owned(userId, id)).get()) ??
    null
  );
}
export function listWriting(db: Database, userId: string) {
  return db
    .select(selection)
    .from(writing)
    .where(eq(writing.userId, userId))
    .orderBy(
      desc(writing.date),
      desc(writing.time),
      desc(writing.createdAt),
      desc(writing.id),
    );
}
export async function createWriting(
  db: Database,
  userId: string,
  input: Omit<WritingEntry, 'updatedAt' | 'date' | 'time'> & {
    date?: string;
    time?: string;
  },
) {
  const data = writingCreateSchema.parse(input);
  // Retrying an acknowledged-but-lost POST must never create another entry.
  await db
    .insert(writing)
    .values({ ...data, userId, updatedAt: data.createdAt })
    .onConflictDoNothing();
  const saved = await findWriting(db, userId, data.id);
  if (
    !saved ||
    saved.content !== data.content ||
    saved.date !== data.date ||
    saved.time !== data.time ||
    saved.createdAt !== data.createdAt
  )
    throw new ApiError(
      409,
      'This writing ID is already in use. Your draft has been kept.',
    );
  return saved;
}
export async function updateWriting(
  db: Database,
  userId: string,
  id: string,
  content?: string,
  date?: string,
  time?: string,
) {
  const saved = await db
    .update(writing)
    .set({
      ...(content !== undefined ? { content } : {}),
      ...(date ? { date } : {}),
      ...(time ? { time } : {}),
      updatedAt: new Date().toISOString(),
    })
    .where(owned(userId, id))
    .returning(selection)
    .get();
  if (!saved) throw new ApiError(404, 'Writing entry not found.');
  return saved;
}
export async function deleteWriting(db: Database, userId: string, id: string) {
  const saved = await db
    .delete(writing)
    .where(owned(userId, id))
    .returning({ id: writing.id })
    .get();
  if (!saved) throw new ApiError(404, 'Writing entry not found.');
}
