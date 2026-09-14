import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { HTTPException } from 'hono/http-exception';
import {
  colors,
  isDate,
  isWeek,
  descendants,
  type Task,
  type TaskPatch,
} from '../lib/tasks';

type Bindings = { DB: D1Database };
const selection =
  'id, week, parent_id AS parentId, title, notes, color, position, collapsed, completed_at AS completedAt, completed_date AS completedDate, revision, created_at AS createdAt, updated_at AS updatedAt';
export const api = new Hono<{ Bindings: Bindings }>().basePath('/api');
api.use('*', bodyLimit({ maxSize: 64 * 1024 }));
api.use('*', async (c, next) => {
  c.header('Cache-Control', 'no-store');
  if (!['GET', 'HEAD'].includes(c.req.method)) {
    const origin = c.req.header('Origin');
    if (origin && origin !== new URL(c.req.url).origin)
      return c.json({ error: 'This request came from another site.' }, 403);
    if (
      c.req.method !== 'DELETE' &&
      !c.req.header('content-type')?.includes('application/json')
    )
      return c.json({ error: 'Expected JSON.' }, 415);
  }
  await next();
});
api.onError((error, c) => {
  if (error instanceof HTTPException)
    return c.json({ error: error.message }, error.status);
  console.error('Task API error', error);
  return c.json(
    { error: 'Could not save your changes. Please try again.' },
    500,
  );
});
function fail(message: string): never {
  throw new HTTPException(400, { message });
}
async function body(request: Request): Promise<Record<string, unknown>> {
  try {
    const v = await request.json();
    if (!v || typeof v !== 'object' || Array.isArray(v)) fail('Invalid task.');
    return v as Record<string, unknown>;
  } catch {
    fail('Invalid task.');
  }
}
async function list(db: D1Database, week: string): Promise<Task[]> {
  return (
    await db
      .prepare(
        `SELECT ${selection} FROM tasks WHERE week = ? ORDER BY position, id`,
      )
      .bind(week)
      .all<Task>()
  ).results;
}
async function get(db: D1Database, id: string): Promise<Task> {
  const task = await db
    .prepare(`SELECT ${selection} FROM tasks WHERE id = ?`)
    .bind(id)
    .first<Task>();
  if (!task)
    throw new HTTPException(404, { message: 'This task no longer exists.' });
  return task;
}
function textValue(value: unknown, max: number, label: string): string {
  if (typeof value !== 'string' || value.length > max)
    fail(`${label} must be at most ${max} characters.`);
  return value;
}
function validatePatch(v: Record<string, unknown>): TaskPatch {
  const p: TaskPatch = {};
  if ('title' in v) p.title = textValue(v.title, 500, 'Task title');
  if ('notes' in v) p.notes = textValue(v.notes, 20000, 'Notes');
  if ('color' in v) {
    if (!colors.includes(v.color as never)) fail('Invalid color.');
    p.color = v.color as Task['color'];
  }
  if ('position' in v) {
    if (
      typeof v.position !== 'number' ||
      !Number.isFinite(v.position) ||
      Math.abs(v.position) > 1e12
    )
      fail('Invalid position.');
    p.position = v.position;
  }
  if ('collapsed' in v) {
    if (v.collapsed !== 0 && v.collapsed !== 1)
      fail('Invalid collapsed state.');
    p.collapsed = v.collapsed;
  }
  if ('week' in v) {
    if (!isWeek(v.week)) fail('Choose a week beginning on Monday.');
    p.week = v.week;
  }
  if ('parentId' in v) {
    if (
      v.parentId !== null &&
      (typeof v.parentId !== 'string' || v.parentId.length > 80)
    )
      fail('Invalid parent.');
    p.parentId = v.parentId as string | null;
  }
  if ('completed' in v) {
    if (typeof v.completed !== 'boolean') fail('Invalid completion state.');
    p.completed = v.completed;
    if (v.completed) {
      if (!isDate(v.completedDate)) fail('Choose a valid completion date.');
      p.completedDate = v.completedDate;
    }
  }
  return p;
}
api.get('/tasks', async (c) => {
  const week = c.req.query('week');
  if (!isWeek(week)) fail('Choose a valid week.');
  return c.json({ tasks: await list(c.env.DB, week) });
});
api.post('/tasks', async (c) => {
  const v = await body(c.req.raw);
  const p = validatePatch(v);
  if (!p.week) fail('A week is required.');
  const id =
    typeof v.id === 'string' && /^[a-zA-Z0-9-]{1,80}$/.test(v.id)
      ? v.id
      : crypto.randomUUID();
  if (p.parentId) {
    const parent = await get(c.env.DB, p.parentId);
    if (parent.week !== p.week) fail('Parent must be in the same week.');
  }
  const now = new Date().toISOString();
  await c.env.DB.prepare(
    'INSERT INTO tasks (id, week, parent_id, title, notes, color, position, collapsed, completed_at, completed_date, revision, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, NULL, NULL, 0, ?, ?) ON CONFLICT(id) DO NOTHING',
  )
    .bind(
      id,
      p.week,
      p.parentId ?? null,
      p.title ?? '',
      p.notes ?? '',
      p.color ?? 'none',
      p.position ?? 0,
      now,
      now,
    )
    .run();
  return c.json({ task: await get(c.env.DB, id) }, 201);
});
api.patch('/tasks/:id', async (c) => {
  const id = c.req.param('id');
  const v = await body(c.req.raw);
  const p = validatePatch(v);
  const previous = await get(c.env.DB, id);
  if (!Number.isInteger(v.revision) || v.revision !== previous.revision)
    return c.json(
      {
        error:
          'This task changed on another device. Review your edits, then Retry to save them.',
        task: previous,
      },
      409,
    );
  const all = await list(c.env.DB, previous.week);
  const subtree = descendants(all, id);
  const next = { ...previous, ...p };
  if (p.week && p.week !== previous.week && p.parentId === undefined)
    next.parentId = null;
  if (next.parentId) {
    if (subtree.some((t) => t.id === next.parentId))
      fail('A task cannot be nested inside itself.');
    const parent = await get(c.env.DB, next.parentId);
    if (parent.week !== next.week) fail('Parent must be in the same week.');
  }
  const now = new Date().toISOString();
  const completedAt =
    p.completed === undefined ? previous.completedAt : p.completed ? now : null;
  const completedDate =
    p.completed === undefined
      ? previous.completedDate
      : p.completed
        ? p.completedDate!
        : null;
  const result = await c.env.DB.prepare(`WITH RECURSIVE subtree(id) AS (
    SELECT id FROM tasks WHERE id=? AND revision=?
    UNION ALL SELECT t.id FROM tasks t JOIN subtree s ON t.parent_id=s.id WHERE ?=1
  ) UPDATE tasks SET week=?,
    parent_id=CASE WHEN id=? THEN ? ELSE parent_id END,
    title=CASE WHEN id=? THEN ? ELSE title END,
    notes=CASE WHEN id=? THEN ? ELSE notes END,
    color=CASE WHEN id=? THEN ? ELSE color END,
    position=CASE WHEN id=? THEN ? ELSE position END,
    collapsed=CASE WHEN id=? THEN ? ELSE collapsed END,
    completed_at=CASE WHEN id=? THEN ? ELSE completed_at END,
    completed_date=CASE WHEN id=? THEN ? ELSE completed_date END,
    revision=revision+1, updated_at=? WHERE id IN (SELECT id FROM subtree) RETURNING id`)
    .bind(
      id,
      previous.revision,
      next.week !== previous.week ? 1 : 0,
      next.week,
      id,
      next.parentId,
      id,
      next.title,
      id,
      next.notes,
      id,
      next.color,
      id,
      next.position,
      id,
      next.collapsed,
      id,
      completedAt,
      id,
      completedDate,
      now,
    )
    .first();
  if (!result)
    throw new HTTPException(409, {
      message:
        'This task changed on another device. Reload to get the latest version.',
    });
  return c.json({
    task: await get(c.env.DB, id),
    tasks: (await list(c.env.DB, next.week)).filter((t) =>
      next.week !== previous.week
        ? subtree.some((child) => child.id === t.id)
        : t.id === id,
    ),
  });
});
api.delete('/tasks/:id', async (c) => {
  const id = c.req.param('id');
  const task = await c.env.DB.prepare(
    `SELECT ${selection} FROM tasks WHERE id=?`,
  )
    .bind(id)
    .first<Task>();
  if (!task) return c.json({ deleted: id });
  const revision = Number(c.req.query('revision'));
  if (!Number.isInteger(revision)) fail('Revision is required.');
  const result = await c.env.DB.prepare(
    'DELETE FROM tasks WHERE id=? AND revision=? RETURNING id',
  )
    .bind(task.id, revision)
    .first();
  if (!result)
    return c.json(
      {
        error:
          'This task changed on another device. Review it, then Retry to delete it.',
        task: await get(c.env.DB, task.id),
      },
      409,
    );
  return c.json({ deleted: task.id });
});
