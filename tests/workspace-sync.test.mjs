import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';

async function module(path) {
  const result = await build({
    entryPoints: [path],
    bundle: true,
    platform: 'node',
    format: 'esm',
    write: false,
  });
  return import(
    'data:text/javascript;base64,' +
      Buffer.from(result.outputFiles[0].text).toString('base64')
  );
}
const { WorkspaceSync, workspaceChange, normalizeOrder, applyWorkspaceChange } =
  await module('src/lib/workspace-sync.ts');
const { persistWorkspaceChange } = await module(
  'src/lib/workspace-persistence.ts',
);
const task = (id, position, extra = {}) => ({
  id,
  position,
  title: id,
  notes: '',
  projectId: null,
  parentId: null,
  date: null,
  time: null,
  done: false,
  completedAt: null,
  createdAt: 123456789,
  subtasks: [],
  ...extra,
});
const initial = () => ({
  projects: [],
  tasks: [task('a', 0), task('b', 1024), task('c', 2048)],
});
const tick = () => new Promise((resolve) => setImmediate(resolve));
const changed = (before, next) =>
  workspaceChange(before, normalizeOrder(before, next));

function harness(workspace = initial()) {
  let current = workspace;
  let count = 0;
  const calls = [],
    errors = [];
  const sync = new WorkspaceSync(
    workspace,
    (change, saved) =>
      new Promise((resolve, reject) =>
        calls.push({
          change,
          success: () => {
            saved(change);
            resolve();
          },
          fail: () => reject(new Error('Save failed')),
        }),
      ),
    (next, pending) => {
      current = next;
      count = pending;
    },
    (error) => errors.push(error),
  );
  return {
    sync,
    calls,
    errors,
    get current() {
      return current;
    },
    get count() {
      return count;
    },
    edit: (id, patch) =>
      sync.enqueue(
        changed(current, {
          ...current,
          tasks: current.tasks.map((row) =>
            row.id === id ? { ...row, ...patch } : row,
          ),
        }),
      ),
  };
}

test('deleting an early task sends one DELETE, without renumbering later tasks', async () => {
  const before = initial();
  const change = changed(before, { ...before, tasks: before.tasks.slice(1) });
  const calls = [];
  await persistWorkspaceChange(
    change,
    () => {},
    async (path, options) => calls.push([path, options.method]),
  );
  assert.deepEqual(calls, [['/tasks/a', 'DELETE']]);
});

test('legacy equal ranks do not create extra saves on completion or deletion', () => {
  const before = {
    projects: [],
    tasks: [task('a', 0), task('b', 0), task('c', 0)],
  };
  assert.equal(
    changed(before, { ...before, tasks: before.tasks.slice(1) }).tasks.length,
    1,
  );
  assert.equal(
    changed(before, {
      ...before,
      tasks: before.tasks.map((row) =>
        row.id === 'a' ? { ...row, done: true } : row,
      ),
    }).tasks.length,
    1,
  );
});

test('task and project updates send only fields the user changed', async () => {
  const before = {
    ...initial(),
    projects: [
      { id: 'p', name: 'Project', color: 'blue', position: 0, archived: false },
    ],
  };
  const next = {
    tasks: before.tasks.map((row) =>
      row.id === 'a' ? { ...row, title: 'Renamed' } : row,
    ),
    projects: [{ ...before.projects[0], color: 'green' }],
  };
  const calls = [];
  await persistWorkspaceChange(
    changed(before, next),
    () => {},
    async (path, options) => calls.push([path, JSON.parse(options.body)]),
  );
  assert.deepEqual(calls, [
    ['/projects/p', { color: 'green' }],
    ['/tasks/a', { title: 'Renamed' }],
  ]);
});

test('project deletion and moves use the server cascade instead of one request per child', async () => {
  const before = {
    projects: [{ id: 'p', name: 'Project', color: 'green', position: 0 }],
    tasks: [
      task('a', 0, {
        projectId: 'p',
        subtasks: [{ id: 'child', title: 'Child', done: false, position: 0 }],
      }),
    ],
  };
  const next = {
    projects: [],
    tasks: [{ ...before.tasks[0], projectId: null }],
  };
  const calls = [];
  const deletion = changed(before, next);
  let confirmed = before;
  await persistWorkspaceChange(
    deletion,
    (part) => {
      confirmed = applyWorkspaceChange(confirmed, part);
    },
    async (path, options) => calls.push([path, options.method]),
  );
  assert.deepEqual(calls, [['/projects/p', 'DELETE']]);
  assert.equal(confirmed.tasks[0].projectId, null);
  calls.length = 0;
  await persistWorkspaceChange(
    changed(before, { ...next, projects: before.projects }),
    () => {},
    async (path, options) => calls.push([path, options.method]),
  );
  assert.deepEqual(calls, [['/tasks/a', 'PATCH']]);
});

test('failed project deletion does not confirm unsaved cascading task changes', async () => {
  const before = {
    projects: [{ id: 'p', name: 'Project', color: 'green', position: 0 }],
    tasks: [task('a', 0, { projectId: 'p' })],
  };
  const parts = [];
  await assert.rejects(
    persistWorkspaceChange(
      changed(before, {
        projects: [],
        tasks: [{ ...before.tasks[0], projectId: null }],
      }),
      (part) => parts.push(part),
      async () => {
        throw new Error('Delete failed');
      },
    ),
  );
  assert.deepEqual(parts, []);
});

test('unrelated saves start concurrently and a failure keeps the successful change', async () => {
  const h = harness();
  const a = h.edit('a', { title: 'First change' });
  const b = h.edit('b', { notes: 'Keep this note' });
  assert.equal(h.calls.length, 2);
  assert.equal(h.count, 2);
  h.calls[1].success();
  await b;
  h.calls[0].fail();
  assert.equal(await a, false);
  assert.equal(h.current.tasks[0].title, 'a');
  assert.equal(h.current.tasks[1].notes, 'Keep this note');
  assert.equal(h.count, 0);
});

test('same-task edits keep click order and rebase after an earlier failure', async () => {
  const h = harness();
  const a = h.edit('a', { title: 'Will fail' });
  const b = h.edit('a', { notes: 'Later note' });
  assert.equal(h.calls.length, 1);
  h.calls[0].fail();
  await a;
  assert.equal(h.calls.length, 2);
  assert.equal(h.current.tasks[0].title, 'a');
  assert.equal(h.current.tasks[0].notes, 'Later note');
  h.calls[1].success();
  await b;
  assert.equal(h.current.tasks[0].title, 'a');
  assert.equal(h.current.tasks[0].notes, 'Later note');
});

test('a later note edit does not carry a failed project move into its children', async () => {
  const before = initial();
  before.projects = [{ id: 'p', name: 'Project', color: 'blue', position: 0 }];
  before.tasks[0].subtasks = [
    { id: 'child', title: 'Child', done: false, position: 0 },
  ];
  const h = harness(before);
  const move = h.edit('a', { projectId: 'p' });
  const note = h.edit('a', { notes: 'Keep this note' });
  h.calls[0].fail();
  await move;
  h.calls[1].success();
  await note;
  assert.equal(h.current.tasks[0].projectId, null);
  assert.equal(h.current.tasks[0].subtasks[0].projectId, null);
});

test('delete then undo waits for deletion and restores the original tree', async () => {
  const before = initial();
  before.tasks[0].subtasks = [
    { id: 'child', title: 'A step', done: false, position: 0 },
  ];
  const h = harness(before);
  const deletion = h.sync.enqueue(
    changed(h.current, { ...h.current, tasks: h.current.tasks.slice(1) }),
  );
  const undo = h.sync.enqueue(
    changed(h.current, {
      ...h.current,
      tasks: [before.tasks[0], ...h.current.tasks],
    }),
  );
  assert.equal(h.calls.length, 1);
  h.calls[0].success();
  await deletion;
  assert.equal(h.calls.length, 2);
  h.calls[1].success();
  await undo;
  assert.equal(h.current.tasks[0].id, 'a');
  assert.equal(h.current.tasks[0].subtasks[0].id, 'child');
});

test('creating a project completes before a dependent task save starts', async () => {
  const h = harness();
  const project = { id: 'p', name: 'New project', color: 'blue', position: 0 };
  const creation = h.sync.enqueue(
    changed(h.current, { ...h.current, projects: [project] }),
  );
  const move = h.edit('a', { projectId: 'p' });
  assert.equal(h.calls.length, 1);
  h.calls[0].success();
  await creation;
  assert.equal(h.calls.length, 2);
  h.calls[1].success();
  await move;
  assert.equal(h.current.tasks[0].projectId, 'p');
});

test('reordering and hierarchy moves persist ranks while preserving task details', () => {
  const before = initial();
  const reordered = normalizeOrder(before, {
    ...before,
    tasks: [before.tasks[2], before.tasks[0], before.tasks[1]],
  });
  assert.deepEqual(
    applyWorkspaceChange(before, workspaceChange(before, reordered)).tasks.map(
      (row) => row.id,
    ),
    ['c', 'a', 'b'],
  );
  const nested = normalizeOrder(before, {
    ...before,
    tasks: [
      { ...before.tasks[1], subtasks: [before.tasks[0]] },
      before.tasks[2],
    ],
  });
  const result = applyWorkspaceChange(before, workspaceChange(before, nested));
  assert.equal(result.tasks[0].subtasks[0].id, 'a');
  assert.equal(
    result.tasks[0].subtasks[0].createdAt,
    before.tasks[0].createdAt,
  );
});

test('reordering visible slots preserves the saved ranks of hidden tasks', () => {
  const before = initial();
  before.tasks = before.tasks.map((row, i) => ({
    ...row,
    position: i * 10 + 100,
  }));
  const change = changed(before, {
    ...before,
    tasks: [before.tasks[2], before.tasks[1], before.tasks[0]],
  });
  assert.deepEqual(
    change.tasks.map((edit) => edit.id),
    ['c', 'a'],
  );
  assert.equal(applyWorkspaceChange(before, change).tasks[1].position, 110);
});

test('rank writes settle all responses before reporting a partial failure', async () => {
  const before = initial();
  const change = changed(before, {
    ...before,
    tasks: [before.tasks[2], before.tasks[1], before.tasks[0]],
  });
  const calls = [],
    parts = [];
  let finished = false;
  const save = persistWorkspaceChange(
    change,
    (part) => parts.push(part),
    (path) =>
      new Promise((resolve, reject) => calls.push({ path, resolve, reject })),
  ).catch(() => {
    finished = true;
  });
  assert.equal(calls.length, 2);
  calls[0].reject(new Error('One rank failed'));
  await tick();
  assert.equal(finished, false);
  calls[1].resolve({ ok: true });
  await save;
  assert.equal(parts.length, 1);
});

test('partial hierarchy writes keep children while the parent is demoted', async () => {
  const before = initial();
  before.tasks[0].subtasks = [
    { id: 'child', title: 'A step', done: false, position: 0 },
  ];
  const next = {
    projects: [],
    tasks: [
      {
        ...before.tasks[1],
        subtasks: [before.tasks[0], ...before.tasks[0].subtasks],
      },
      before.tasks[2],
    ],
  };
  let current;
  const sync = new WorkspaceSync(
    before,
    async (change, saved) => {
      for (const edit of change.tasks) {
        saved({ tasks: [edit], projects: [] });
        await tick();
      }
    },
    (next) => {
      current = next;
    },
    () => {},
  );
  await sync.enqueue(changed(before, next));
  assert.deepEqual(
    current.tasks[0].subtasks.map((row) => row.id),
    ['a', 'child'],
  );
});
