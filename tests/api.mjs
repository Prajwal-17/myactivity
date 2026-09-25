import assert from 'node:assert/strict';
import { login } from './auth.mjs';
const cookie = await login();
import { randomUUID } from 'node:crypto';
import {
  completionLabel,
  monday,
  dateKey,
  isDate,
  flatten,
  nextPosition,
} from '../lib/tasks.ts';
const base = process.env.TODO_TEST_URL || 'http://localhost:3000';
const week = '2035-01-01',
  next = '2035-01-08';
const ids = [];
async function req(path, method = 'GET', data, status = 200, headers = {}) {
  const r = await fetch(base + '/api' + path, {
    method,
    headers: data
      ? { 'Content-Type': 'application/json', Cookie: cookie, ...headers }
      : { Cookie: cookie, ...headers },
    body: data ? JSON.stringify(data) : undefined,
  });
  const text = await r.text();
  let value;
  try {
    value = JSON.parse(text);
  } catch {
    value = { error: text };
  }
  assert.equal(r.status, status, JSON.stringify(value));
  return value;
}
async function create(title, parentId = null) {
  const id = randomUUID();
  ids.push(id);
  return (
    await req(
      '/tasks',
      'POST',
      { id, week, parentId, title, position: ids.length * 1024 },
      201,
    )
  ).task;
}
try {
  assert.equal(completionLabel('2026-09-22'), '22 Tue');
  assert.equal(monday(new Date('2026-09-20T12:00:00')), '2026-09-14');
  assert.equal(isDate('2026-02-31'), false);
  await req('/tasks?week=2026-09-15', 'GET', undefined, 400);
  await req('/tasks', 'POST', { week, title: 'x' }, 403, {
    Origin: 'https://another.example',
  });
  assert.equal(
    (await fetch(base + '/api/tasks?week=' + week)).status,
    401,
    'tasks require authentication',
  );
  let root = await create('Plan the project');
  let child = await create('Build the editor', root.id);
  await req(
    '/tasks',
    'POST',
    { week, parentId: child.id, title: 'Too deep' },
    400,
  );
  let grandchild = await create('Keyboard reordering', root.id);
  const retry = await req(
    '/tasks',
    'POST',
    { id: root.id, week, title: 'Plan the project' },
    201,
  );
  assert.equal(retry.task.id, root.id);
  let state = await req('/tasks?week=' + week);
  assert.equal(state.tasks.filter((t) => ids.includes(t.id)).length, 3);
  assert.deepEqual(
    flatten(state.tasks.filter((t) => ids.includes(t.id))).map((r) => r.depth),
    [0, 1, 1],
  );
  await req(
    '/tasks/' + root.id,
    'PATCH',
    { parentId: grandchild.id, revision: 0 },
    400,
  );
  root = (
    await req('/tasks/' + root.id, 'PATCH', {
      notes: 'Notes survive reloads',
      color: 'lavender',
      revision: 0,
    })
  ).task;
  assert.equal(root.notes, 'Notes survive reloads');
  assert.equal(root.color, 'lavender');
  const mutationId = randomUUID(),
    revisionBefore = root.revision;
  const patch = {
    title: 'Retry-safe edit',
    revision: revisionBefore,
    mutationId,
  };
  root = (await req('/tasks/' + root.id, 'PATCH', patch)).task;
  const replay = (await req('/tasks/' + root.id, 'PATCH', patch)).task;
  assert.equal(
    replay.revision,
    root.revision,
    'A lost acknowledgement must not apply a patch twice',
  );
  const all = await req('/tasks?all=1');
  assert(all.tasks.some((t) => t.id === root.id));
  assert(Array.isArray(all.images));
  assert.equal((await fetch(base + '/api/tasks?all=1')).status, 401);
  await req('/tasks/' + root.id, 'PATCH', { title: 'stale', revision: 0 }, 409);
  root = (
    await req('/tasks/' + root.id, 'PATCH', {
      completed: true,
      completedDate: '2026-09-22',
      revision: root.revision,
    })
  ).task;
  assert.equal(root.completedDate, '2026-09-22');
  assert.ok(root.completedAt);
  root = (
    await req('/tasks/' + root.id, 'PATCH', {
      assignedDate: week,
      revision: root.revision,
    })
  ).task;
  assert.equal(
    root.completedDate,
    '2026-09-22',
    'Scheduling does not rewrite completion history',
  );
  root = (
    await req('/tasks/' + root.id, 'PATCH', {
      completed: false,
      revision: root.revision,
    })
  ).task;
  assert.equal(root.completedDate, null);
  const moved = await req('/tasks/' + root.id, 'PATCH', {
    week: next,
    revision: root.revision,
  });
  root = moved.task;
  assert.equal(moved.tasks.filter((t) => ids.includes(t.id)).length, 3);
  assert.ok(
    moved.tasks.filter((t) => ids.includes(t.id)).every((t) => t.week === next),
  );
  state = await req('/tasks?week=' + week);
  assert.ok(state.tasks.every((t) => !ids.includes(t.id)));
  child = moved.tasks.find((t) => t.id === child.id);
  grandchild = moved.tasks.find((t) => t.id === grandchild.id);
  child = (
    await req('/tasks/' + child.id, 'PATCH', {
      parentId: null,
      position: 8192,
      revision: child.revision,
    })
  ).task;
  assert.equal(child.parentId, null);
  child = (
    await req('/tasks/' + child.id, 'PATCH', {
      parentId: root.id,
      revision: child.revision,
    })
  ).task;
  const dayMoved = await req('/tasks/' + root.id, 'PATCH', {
    assignedDate: '2035-01-09',
    revision: root.revision,
  });
  assert.equal(
    dayMoved.tasks.length,
    3,
    'Same-week day moves return updated child revisions',
  );
  root = dayMoved.task;
  assert.equal(root.assignedDate, '2035-01-09');
  const scheduled = await req('/tasks?week=' + next);
  assert.ok(
    scheduled.tasks
      .filter((t) => ids.includes(t.id))
      .every((t) => t.assignedDate === '2035-01-09'),
    'Subtasks follow their parent date',
  );
  await req(
    '/tasks/' + grandchild.id,
    'PATCH',
    {
      parentId: child.id,
      revision: scheduled.tasks.find((t) => t.id === grandchild.id).revision,
    },
    400,
  );
  const later = await req('/tasks/' + root.id, 'PATCH', {
    week: 'someday',
    revision: root.revision,
  });
  root = later.task;
  assert.equal(root.assignedDate, null);
  assert.equal(later.tasks.length, 3);
  assert.ok(later.tasks.every((t) => t.week === 'someday'));
  assert.ok(
    (await req('/tasks?week=' + week)).tasks.some((t) => t.id === root.id),
    'Some day is shared across weeks',
  );
  await req('/tasks/' + root.id + '?revision=' + root.revision, 'DELETE');
  state = await req('/tasks?week=' + next);
  assert.ok(state.tasks.every((t) => !ids.includes(t.id)));
  console.log(
    'PASS: date labels, week boundaries, validation, request origin, idempotent creation, nested persistence, cycle prevention, conflicting edits, completion/reopen, atomic subtree moves, reparenting, and cascade deletion.',
  );
} finally {
  for (const w of [week, next, 'someday']) {
    const r = await req('/tasks?week=' + w);
    for (const t of r.tasks.filter((t) => ids.includes(t.id) && !t.parentId)) {
      await req('/tasks/' + t.id + '?revision=' + t.revision, 'DELETE');
    }
  }
}
