import { eq, or, asc, getTableColumns } from 'drizzle-orm';
import { tasks } from '@/db/schema';
import type { Database } from '@/db';
import { ApiError } from './http';
const { lastMutationId: _mutation, ...fields } = getTableColumns(tasks);
export const taskFields = fields;
export async function getTask(db: Database, id: string) {
  const task = await db
    .select(taskFields)
    .from(tasks)
    .where(eq(tasks.id, id))
    .get();
  if (!task) throw new ApiError(404, 'This task no longer exists.');
  return task;
}
export function listTasks(db: Database, week: string) {
  return db
    .select(taskFields)
    .from(tasks)
    .where(or(eq(tasks.week, week), eq(tasks.week, 'someday')))
    .orderBy(asc(tasks.position), asc(tasks.id))
    .all();
}
