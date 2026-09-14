import assert from 'node:assert/strict';
import { build } from 'esbuild';
await build({
  entryPoints: ['lib/task-tree.ts'],
  outfile: '.wrangler/tests/task-tree.mjs',
  bundle: true,
  format: 'esm',
  platform: 'node',
  logLevel: 'silent',
});
const { projectDrop, outlineRows } =
  await import('../.wrangler/tests/task-tree.mjs');
const week = '2026-09-14';
const task = (id, parentId = null, position = 1024, extra = {}) => ({
  id,
  parentId,
  position,
  week,
  title: id,
  collapsed: 0,
  ...extra,
});
const items = [
  task('a', null, 1024, { collapsed: 1 }),
  task('a1', 'a', 1024),
  task('a2', 'a', 2048),
  task('b', null, 2048),
  task('c', null, 3072),
  task('later', null, 1024, { week: 'someday' }),
];
assert.deepEqual(
  outlineRows(items.filter((t) => t.week === week)).map((r) => r.task.id),
  ['a', 'a1', 'a2', 'b', 'c'],
  'old collapse flags cannot hide children',
);
let p = projectDrop(items, 'b', 'a', true, 28, 28);
assert.equal(p.parentId, 'a');
assert.equal(p.beforeId, 'a1');
assert.equal(p.depth, 1);
assert.ok(p.position < 1024);
p = projectDrop(items, 'b', 'a', true, 0, 28);
assert.equal(p.parentId, null);
assert.equal(p.beforeId, 'c');
assert.ok(
  p.position > 1024 && p.position < 3072,
  'root after a parent lands after its subtree',
);
p = projectDrop(items, 'a1', 'c', true, -28, 28);
assert.equal(p.parentId, null);
assert.equal(p.beforeId, null);
assert.ok(p.position > 3072);
assert.equal(
  projectDrop(items, 'a', 'a2', true, 28, 28),
  null,
  'cannot nest inside own subtree',
);
p = projectDrop(items, 'a', 'section:someday', true, 80, 28);
assert.equal(p.week, 'someday');
assert.equal(p.parentId, null);
p = projectDrop(items, 'b', 'a', false, 28, 28);
assert.equal(p.depth, 0, 'first item cannot be an orphan child');
console.log(
  'PASS: nesting projection, unnesting, subtree boundaries, cycle exclusion, old collapsed tasks, and cross-list drops.',
);
