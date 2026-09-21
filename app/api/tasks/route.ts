import { asc, eq } from 'drizzle-orm';
import { tasks, taskImages, weeklyFocus } from '@/db/schema';
import { isWeek, monday, parseDate } from '@/lib/tasks';
import { handle } from '../_lib/handler';
import { fail, readJson } from '../_lib/http';
import { validatePatch } from '../_lib/validation';
import { getTask, listTasks, taskFields } from '../_lib/tasks';
export function GET(request: Request) {
  return handle(request, async ({ db }) => {
    const query = new URL(request.url).searchParams;
    if (query.get('all') === '1') {
      const [all, images, focus] = await Promise.all([
        db
          .select(taskFields)
          .from(tasks)
          .orderBy(asc(tasks.position), asc(tasks.id))
          .all(),
        db
          .select({
            id: taskImages.id,
            taskId: taskImages.taskId,
            name: taskImages.name,
            mime: taskImages.mime,
            size: taskImages.size,
          })
          .from(taskImages)
          .innerJoin(tasks, eq(taskImages.taskId, tasks.id))
          .orderBy(asc(taskImages.createdAt), asc(taskImages.id))
          .all(),
        db.select().from(weeklyFocus).all(),
      ]);
      return Response.json({ tasks: all, images, focus });
    }
    const week = query.get('week');
    if (!isWeek(week)) fail('Choose a valid week.');
    return Response.json({ tasks: await listTasks(db, week) });
  });
}
export function POST(request: Request) {
  return handle(request, async ({ db }) => {
    const value = await readJson(request),
      patch = validatePatch(value);
    if (!patch.week) fail('A week is required.');
    if (
      patch.assignedDate &&
      monday(parseDate(patch.assignedDate)) !== patch.week
    )
      fail('The assigned date must belong to this week.');
    const id =
      typeof value.id === 'string' && /^[a-zA-Z0-9-]{1,80}$/.test(value.id)
        ? value.id
        : crypto.randomUUID();
    if (patch.parentId) {
      const parent = await getTask(db, patch.parentId);
      if (parent.week !== patch.week) fail('Parent must be in the same week.');
      if (parent.parentId) fail('Subtasks cannot contain more subtasks.');
    }
    const now = new Date().toISOString();
    await db
      .insert(tasks)
      .values({
        id,
        week: patch.week,
        parentId: patch.parentId ?? null,
        assignedDate: patch.assignedDate ?? null,
        title: patch.title ?? '',
        notes: patch.notes ?? '',
        color: patch.color ?? 'none',
        attention:
          patch.attention ?? (patch.week === 'someday' ? 'parked' : 'next'),
        isCommitment: patch.isCommitment ?? false,
        dueDate: patch.dueDate ?? null,
        snoozedUntil: patch.snoozedUntil ?? null,
        position: patch.position ?? 0,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing()
      .run();
    return Response.json({ task: await getTask(db, id) }, { status: 201 });
  });
}
