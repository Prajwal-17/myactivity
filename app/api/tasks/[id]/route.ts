import { and, eq, inArray, sql } from 'drizzle-orm';
import { tasks } from '@/db/schema';
import { descendants, monday, parseDate } from '@/lib/tasks';
import { handle, type TaskParams } from '../../_lib/handler';
import { fail, readJson } from '../../_lib/http';
import { validatePatch, patchAlreadyApplied } from '../../_lib/validation';
import { getTask, listTasks, taskFields } from '../../_lib/tasks';
import { purgeOrphanImages } from '../../_lib/images';
export function PATCH(request: Request, context: TaskParams) {
  return handle(request, async ({ db }) => {
    const { id } = await context.params;
    const value = await readJson(request),
      patch = validatePatch(value);
    const previous = await getTask(db, id);
    if (
      typeof value.mutationId === 'string' &&
      /^[a-zA-Z0-9-]{1,80}$/.test(value.mutationId) &&
      Number.isInteger(value.revision) &&
      (value.revision as number) < previous.revision &&
      patchAlreadyApplied(previous, patch)
    )
      return Response.json({
        task: previous,
        tasks: descendants(await listTasks(db, previous.week), id),
      });
    const conflict = async () =>
      Response.json(
        {
          error:
            'This task changed on another device. Review your edits, then Retry to save them.',
          task: await getTask(db, id),
        },
        { status: 409 },
      );
    if (
      !Number.isInteger(value.revision) ||
      value.revision !== previous.revision
    )
      return conflict();
    const subtree = descendants(await listTasks(db, previous.week), id);
    const next = { ...previous, ...patch };
    if (patch.week && patch.week !== previous.week) {
      if (patch.parentId === undefined) next.parentId = null;
      if (patch.assignedDate === undefined) next.assignedDate = null;
    }
    if (next.assignedDate && monday(parseDate(next.assignedDate)) !== next.week)
      fail('The assigned date must belong to this week.');
    if (next.parentId) {
      if (subtree.some((t) => t.id === next.parentId))
        fail('A task cannot be nested inside itself.');
      const parent = await getTask(db, next.parentId);
      if (parent.week !== next.week) fail('Parent must be in the same week.');
      if (parent.parentId || subtree.length > 1)
        fail('Subtasks cannot contain more subtasks.');
    }
    const now = new Date().toISOString();
    const moving = next.week !== previous.week;
    const onlyRoot = <T>(column: unknown, value: T) =>
      sql`CASE WHEN ${tasks.id}=${id} THEN ${value} ELSE ${column} END`;
    // One statement gates the whole subtree on the root revision. Concurrent stale
    // writers cannot partially move children or overwrite a newer root.
    const changed = await db
      .update(tasks)
      .set({
        week: next.week,
        assignedDate: sql`CASE WHEN ${tasks.id}=${id} THEN ${next.assignedDate} ELSE ${moving ? null : tasks.assignedDate} END`,
        parentId: onlyRoot(tasks.parentId, next.parentId),
        title: onlyRoot(tasks.title, next.title),
        notes: onlyRoot(tasks.notes, next.notes),
        color: onlyRoot(tasks.color, next.color),
        attention: onlyRoot(tasks.attention, next.attention),
        isCommitment: onlyRoot(tasks.isCommitment, next.isCommitment),
        dueDate: onlyRoot(tasks.dueDate, next.dueDate),
        snoozedUntil: onlyRoot(tasks.snoozedUntil, next.snoozedUntil),
        position: onlyRoot(tasks.position, next.position),
        collapsed: onlyRoot(tasks.collapsed, next.collapsed),
        completedAt: onlyRoot(
          tasks.completedAt,
          patch.completed === undefined
            ? previous.completedAt
            : patch.completed
              ? now
              : null,
        ),
        completedDate: onlyRoot(
          tasks.completedDate,
          patch.completed === undefined
            ? previous.completedDate
            : patch.completed
              ? patch.completedDate!
              : null,
        ),
        revision: sql`${tasks.revision}+1`,
        updatedAt: now,
      })
      .where(
        inArray(
          tasks.id,
          sql`(WITH RECURSIVE branch(id) AS (
      SELECT id FROM tasks WHERE id=${id} AND revision=${previous.revision}
      UNION ALL SELECT t.id FROM tasks t JOIN branch b ON t.parent_id=b.id WHERE ${moving ? 1 : 0}=1
    ) SELECT id FROM branch)`,
        ),
      )
      .returning(taskFields)
      .all();
    const task = changed.find((t) => t.id === id);
    if (!task) return conflict();
    return Response.json({ task, tasks: changed });
  });
}
export function DELETE(request: Request, context: TaskParams) {
  return handle(request, async ({ db, env }) => {
    const { id } = await context.params;
    const task = await db
      .select(taskFields)
      .from(tasks)
      .where(eq(tasks.id, id))
      .get();
    if (!task) {
      await purgeOrphanImages(db, env.IMAGES);
      return Response.json({ deleted: id });
    }
    const raw = new URL(request.url).searchParams.get('revision');
    if (raw === null || !Number.isInteger(Number(raw)))
      fail('Revision is required.');
    const deleted = await db
      .delete(tasks)
      .where(and(eq(tasks.id, id), eq(tasks.revision, Number(raw))))
      .returning({ id: tasks.id })
      .get();
    if (!deleted)
      return Response.json(
        {
          error:
            'This task changed on another device. Review it, then Retry to delete it.',
          task: await getTask(db, id),
        },
        { status: 409 },
      );
    await purgeOrphanImages(db, env.IMAGES);
    return Response.json({ deleted: id });
  });
}
