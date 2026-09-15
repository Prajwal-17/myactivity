import assert from 'node:assert/strict';
import { build } from 'esbuild';
import 'fake-indexeddb/auto';
globalThis.window = new EventTarget();
Object.defineProperty(globalThis, 'navigator', {
  value: {
    onLine: false,
    locks: { request: async (_name, options, run) => (run || options)({}) },
  },
  configurable: true,
});
await build({
  entryPoints: ['lib/offline.ts'],
  outfile: '.wrangler/tests/history.mjs',
  bundle: true,
  format: 'esm',
  platform: 'node',
  logLevel: 'silent',
});
await build({
  entryPoints: ['lib/task-tree.ts', 'lib/task-history.ts'],
  outdir: '.wrangler/tests/history',
  bundle: true,
  format: 'esm',
  platform: 'node',
  outExtension: { '.js': '.mjs' },
  logLevel: 'silent',
});
const { readOffline, offlineFetch, undoOffline, rememberOwner, materialize } =
  await import('../.wrangler/tests/history.mjs');
const { selectionRoots, selectionSubtree, projectDrop, groupPositions } =
  await import('../.wrangler/tests/history/task-tree.mjs');
const { recordUndo, applyUndo } =
  await import('../.wrangler/tests/history/task-history.mjs');
const task = (id, parentId = null, position = 1024) => ({
  id,
  parentId,
  position,
  title: id,
  notes: '',
  week: '2026-09-14',
  assignedDate: null,
  color: 'none',
  collapsed: 0,
  completedAt: null,
  completedDate: null,
  revision: 0,
  createdAt: '2026-09-15T00:00:00Z',
  updatedAt: '2026-09-15T00:00:00Z',
});
const list = [
  task('a'),
  task('a-child', 'a'),
  task('b', null, 2048),
  task('c', null, 3072),
  task('d', null, 4096),
];
assert.deepEqual(
  selectionRoots(list, ['a-child', 'b', 'a']).map((t) => t.id),
  ['a', 'b'],
);
const excluded = selectionSubtree(list, ['a', 'b']);
assert.deepEqual([...excluded], ['a', 'a-child', 'b']);
assert.equal(projectDrop(list, 'a', 'a-child', true, 0, 24, excluded), null);
const plan = projectDrop(list, 'a', 'c', true, 24, 24, excluded);
assert.equal(plan.parentId, 'c');
const positions = groupPositions(list, selectionRoots(list, ['a', 'b']), plan);
assert(positions[0].position < positions[1].position);
const end = projectDrop(list, 'a', 'section:someday', true, 0, 24, excluded);
assert.equal(end.week, 'someday');
assert.equal(end.parentId, null);
await rememberOwner('owner@arc.test');
const post = (value, action) =>
  offlineFetch('/api/tasks', {
    method: 'POST',
    headers: { 'X-Arc-Action': action },
    body: JSON.stringify(value),
  });
await post(task('paste-root'), 'paste');
await post(task('paste-child', 'paste-root'), 'paste');
await offlineFetch('/api/tasks/paste-child', {
  method: 'PATCH',
  headers: { 'X-Arc-Action': 'paste' },
  body: JSON.stringify({
    notes: 'Pasted notes',
    completed: true,
    completedDate: '2026-09-15',
  }),
});
assert.equal((await readOffline()).history.length, 1);
assert.equal(await undoOffline(), true);
assert.equal(materialize(await readOffline()).tasks.length, 0);
assert.equal(
  (await readOffline()).jobs.length,
  0,
  'Unsent pasted outline is cancelled as one action',
);
assert.equal(await undoOffline(), false);
// Inverse operations after synchronization: preserve hierarchy, dates, completion and image metadata.
const base = list.map((t) => ({ ...t }));
base[1].assignedDate = '2026-09-16';
base[1].completedAt = '2026-09-15T00:00:00Z';
base[1].completedDate = '2026-09-15';
const image = {
  id: 'photo',
  taskId: 'a',
  name: 'photo.png',
  mime: 'image/png',
  size: 10,
};
const make = () => ({
  email: 'owner@arc.test',
  tasks: structuredClone(base),
  images: [image],
  jobs: [],
  history: [],
  hydrated: true,
  error: '',
  authRequired: false,
});
const state = make(),
  before = materialize(state);
state.jobs.push({
  kind: 'delete',
  id: 'a',
  revision: 0,
  key: 'deleted',
  at: 'now',
});
recordUndo(state, 'delete', 'test', 'deleted', before, materialize(state));
const applied = materialize(state);
state.tasks = applied.tasks;
state.images = applied.images;
state.jobs = [];
applyUndo(state, state.history[0], materialize);
const restored = materialize(state);
assert.equal(restored.tasks.find((t) => t.id === 'a-child').parentId, 'a');
assert.equal(
  restored.tasks.find((t) => t.id === 'a-child').assignedDate,
  '2026-09-16',
);
assert.equal(
  restored.tasks.find((t) => t.id === 'a-child').completedDate,
  '2026-09-15',
);
assert.deepEqual(restored.images, [image]);
const moved = make(),
  old = materialize(moved);
moved.jobs.push({
  kind: 'patch',
  id: 'a',
  patch: { week: 'someday' },
  revision: 0,
  key: 'move',
  at: 'now',
});
recordUndo(moved, 'move', 'test', 'move', old, materialize(moved));
const destination = materialize(moved);
moved.tasks = destination.tasks;
moved.jobs = [];
applyUndo(moved, moved.history[0], materialize);
assert.equal(
  materialize(moved).tasks.find((t) => t.id === 'a-child').assignedDate,
  '2026-09-16',
);
assert(materialize(moved).tasks.every((t) => t.week === '2026-09-14'));
// A lost acknowledgement must retain the original retry ahead of the inverse, not cancel it.
const lost = make(),
  original = materialize(lost);
lost.jobs.push({
  kind: 'patch',
  id: 'a',
  patch: { title: 'changed' },
  revision: 0,
  key: 'lost',
  at: 'now',
  attempted: true,
});
recordUndo(lost, 'lost', 'test', 'lost', original, materialize(lost));
applyUndo(lost, lost.history[0], materialize);
assert.equal(lost.jobs.length, 2);
assert.equal(materialize(lost).tasks.find((t) => t.id === 'a').title, 'a');
const conflict = make(),
  prior = materialize(conflict);
conflict.jobs.push({
  kind: 'patch',
  id: 'a',
  patch: { title: 'mine' },
  revision: 0,
  key: 'conflict',
  at: 'now',
});
recordUndo(
  conflict,
  'conflict',
  'test',
  'conflict',
  prior,
  materialize(conflict),
);
conflict.jobs = [];
conflict.tasks[0].title = 'remote edit';
assert.throws(
  () => applyUndo(conflict, conflict.history[0], materialize),
  /changed after/,
);
console.log(
  'PASS: selection roots, cycle exclusion, ordered group drops, atomic paste undo, synced subtree/image restoration, move/date undo, lost-ack compensation, and remote-edit protection.',
);
