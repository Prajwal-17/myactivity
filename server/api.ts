import { Hono } from 'hono';
import { getAuth, type Bindings } from './auth';
import { registerImages, purgeOrphanImages } from './images';
import { bodyLimit } from 'hono/body-limit';
import { HTTPException } from 'hono/http-exception';
import {
  colors,
  isDate,
  isWeek,
  monday,
  parseDate,
  descendants,
  type Task,
  type TaskPatch,
} from '../lib/tasks';

const selection =
  'id, week, assigned_date AS assignedDate, parent_id AS parentId, title, notes, color, position, collapsed, completed_at AS completedAt, completed_date AS completedDate, revision, created_at AS createdAt, updated_at AS updatedAt';
export const api = new Hono<{ Bindings: Bindings }>().basePath('/api');
api.use('*', async (c, next) =>
  bodyLimit({
    maxSize:
      c.req.path.endsWith('/images') && c.req.method === 'POST'
        ? 5 * 1024 * 1024
        : 64 * 1024,
  })(c, next),
);
api.use('*', async (c, next) => {
  c.header('Cache-Control', 'no-store');
  if (!['GET', 'HEAD'].includes(c.req.method)) {
    const origin = c.req.header('Origin');
    if (origin && origin !== new URL(c.req.url).origin)
      return c.json({ error: 'This request came from another site.' }, 403);
    if (
      c.req.method !== 'DELETE' &&
      !c.req.header('content-type')?.includes('application/json') &&
      !(
        c.req.path.endsWith('/images') &&
        c.req.method === 'POST' &&
        /^image\/(jpeg|png|webp)$/.test(c.req.header('content-type') || '')
      )
    )
      return c.json({ error: 'Expected JSON.' }, 415);
  }
  await next();
});
api.on(['GET', 'POST'], '/auth/*', async (c) => {
  if (
    ['/api/auth/sign-up/email', '/api/auth/sign-in/email'].includes(c.req.path)
  )
    return c.json({ message: 'Use Google to sign in.' }, 404);
  if (
    c.req.path === '/api/auth/sign-in/social' &&
    (!c.env.GOOGLE_CLIENT_ID || !c.env.GOOGLE_CLIENT_SECRET)
  )
    return c.json({ message: 'Google sign-in is not configured yet.' }, 503);
  return getAuth(c.env, c.req.raw).handler(c.req.raw);
});
api.use('/tasks*', async (c, next) => {
  const session = await getAuth(c.env, c.req.raw).api.getSession({
    headers: c.req.raw.headers,
  });
  if (
    !session ||
    session.user.email.toLowerCase() !== c.env.OWNER_EMAIL.toLowerCase()
  )
    return c.json({ error: 'Sign in to open your planner.' }, 401);
  await next();
});
api.onError((error, c) => {
  if (error instanceof HTTPException)
    return c.json({ error: error.message }, error.status);
  console.error('Arc API error', {
    method: c.req.method,
    path: c.req.path,
    name: error.name,
    message: error.message.split('\n')[0],
  });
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
        `SELECT ${selection} FROM tasks WHERE (week = ? OR week = 'someday') ORDER BY position, id`,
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
  if ('assignedDate' in v) {
    if (v.assignedDate !== null && !isDate(v.assignedDate))
      fail('Choose a valid date.');
    p.assignedDate = v.assignedDate as string | null;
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

const replayFields = [
  'title',
  'notes',
  'week',
  'assignedDate',
  'parentId',
  'color',
  'position',
  'collapsed',
] as const;
function patchAlreadyApplied(task: Task, patch: TaskPatch): boolean {
  if (
    replayFields.some((field) => field in patch && task[field] !== patch[field])
  )
    return false;
  if (patch.completed === undefined) return true;
  if (patch.completed !== Boolean(task.completedAt)) return false;
  return !patch.completed || task.completedDate === patch.completedDate;
}

api.get('/tasks', async (c) => {
  if (c.req.query('all') === '1') {
    const [tasks, images] = await Promise.all([
      c.env.DB.prepare(
        `SELECT ${selection} FROM tasks ORDER BY position, id`,
      ).all<Task>(),
      c.env.DB.prepare(
        'SELECT i.id, i.task_id AS taskId, i.name, i.mime, i.size FROM task_images i JOIN tasks t ON t.id=i.task_id ORDER BY i.created_at, i.id',
      ).all(),
    ]);
    return c.json({ tasks: tasks.results, images: images.results });
  }
  const week = c.req.query('week');
  if (!isWeek(week)) fail('Choose a valid week.');
  return c.json({ tasks: await list(c.env.DB, week) });
});
api.post('/tasks', async (c) => {
  const v = await body(c.req.raw);
  const p = validatePatch(v);
  if (!p.week) fail('A week is required.');
  if (p.assignedDate && monday(parseDate(p.assignedDate)) !== p.week)
    fail('The assigned date must belong to this week.');
  const id =
    typeof v.id === 'string' && /^[a-zA-Z0-9-]{1,80}$/.test(v.id)
      ? v.id
      : crypto.randomUUID();
  if (p.parentId) {
    const parent = await get(c.env.DB, p.parentId);
    if (parent.week !== p.week) fail('Parent must be in the same week.');
    if (parent.parentId) fail('Subtasks cannot contain more subtasks.');
    p.assignedDate = parent.assignedDate;
  }
  if (!p.parentId && !p.assignedDate && p.week !== 'someday')
    p.assignedDate = p.week;
  const now = new Date().toISOString();
  await c.env.DB.prepare(
    'INSERT INTO tasks (id, week, assigned_date, parent_id, title, notes, color, position, collapsed, completed_at, completed_date, revision, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, NULL, 0, ?, ?) ON CONFLICT(id) DO NOTHING',
  )
    .bind(
      id,
      p.week,
      p.assignedDate ?? null,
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
  const mutationId =
    typeof v.mutationId === 'string' &&
    /^[a-zA-Z0-9-]{1,80}$/.test(v.mutationId)
      ? v.mutationId
      : null;
  if (
    mutationId &&
    Number.isInteger(v.revision) &&
    (v.revision as number) < previous.revision &&
    patchAlreadyApplied(previous, p)
  ) {
    // A retry after a lost response is already complete. Compare requested
    // values instead of depending on a newly migrated database column.
    return c.json({
      task: previous,
      tasks: descendants(await list(c.env.DB, previous.week), id),
    });
  }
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
  if (p.week && p.week !== previous.week) {
    if (p.parentId === undefined) next.parentId = null;
    if (p.assignedDate === undefined) next.assignedDate = null;
  }
  if (!next.parentId && !next.assignedDate && next.week !== 'someday')
    next.assignedDate = next.week;
  if (next.assignedDate && monday(parseDate(next.assignedDate)) !== next.week)
    fail('The assigned date must belong to this week.');
  if (next.parentId) {
    if (subtree.some((t) => t.id === next.parentId))
      fail('A task cannot be nested inside itself.');
    const parent = await get(c.env.DB, next.parentId);
    if (parent.week !== next.week) fail('Parent must be in the same week.');
    if (parent.parentId || subtree.length > 1)
      fail('Subtasks cannot contain more subtasks.');
    next.assignedDate = parent.assignedDate;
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
    assigned_date=CASE WHEN id=? THEN ? WHEN ?=1 THEN ? ELSE assigned_date END,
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
      next.week !== previous.week || next.assignedDate !== previous.assignedDate
        ? 1
        : 0,
      next.week,
      id,
      next.assignedDate,
      next.week !== previous.week || next.assignedDate !== previous.assignedDate
        ? 1
        : 0,
      next.assignedDate,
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
    return c.json(
      {
        error:
          'This task changed on another device. Review your edits, then Retry to save them.',
        task: await get(c.env.DB, id),
      },
      409,
    );
  return c.json({
    task: await get(c.env.DB, id),
    tasks: (await list(c.env.DB, next.week)).filter((t) =>
      next.week !== previous.week || next.assignedDate !== previous.assignedDate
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
  if (!task) {
    await purgeOrphanImages(c.env);
    return c.json({ deleted: id });
  }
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
  await purgeOrphanImages(c.env);
  return c.json({ deleted: task.id });
});

registerImages(api);
