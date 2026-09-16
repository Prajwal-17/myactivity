import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
await build({
  entryPoints: ['lib/task-tree.ts'],
  outfile: '.wrangler/tests/calendar-tree.mjs',
  bundle: true,
  format: 'esm',
  platform: 'node',
  logLevel: 'silent',
});
const { projectDayDrop, groupPositions } = await import(
  pathToFileURL(resolve('.wrangler/tests/calendar-tree.mjs')).href
);
const task = (id, assignedDate, position = 1024, extra = {}) => ({
  id,
  title: id,
  week: '2026-09-14',
  assignedDate,
  parentId: null,
  position,
  notes: '',
  color: 'none',
  completedAt: null,
  completedDate: null,
  collapsed: 0,
  revision: 0,
  ...extra,
});
const tasks = [
  task('a', '2026-09-14'),
  task('b', '2026-09-15', 1024),
  task('c', '2026-09-15', 2048),
  task('child', '2026-09-14', 1024, {
    parentId: 'a',
    completedAt: '2026-09-15T12:00:00Z',
  }),
  task('remaining', '2026-09-14', 2048, { parentId: 'a' }),
];
let plan = projectDayDrop(tasks, 'a', 'c', false);
assert.equal(plan.assignedDate, '2026-09-15');
assert.equal(plan.parentId, null);
assert.equal(plan.position, 1536);
assert.equal(
  projectDayDrop(tasks, 'a', 'section:2026-09-20', false).assignedDate,
  '2026-09-20',
);
assert.equal(
  projectDayDrop(tasks, 'a', 'section:2026-09-21', false).week,
  '2026-09-21',
);
assert.equal(
  projectDayDrop(tasks, 'a', 'section:someday', false).week,
  'someday',
);
assert.equal(projectDayDrop(tasks, 'a', 'a', false), null);
assert.equal(
  projectDayDrop(tasks, 'a', 'child', false, new Set(['a', 'child'])),
  null,
);
assert.equal(groupPositions(tasks, [tasks[0]], plan)[0].position, 1536);
const scoped = tasks
  .filter((t) => t.parentId === 'a')
  .map((t) => ({ ...t, parentId: null }));
assert.equal(projectDayDrop(scoped, 'remaining', 'child', false).position, 0);
// Render the actual working surface: child titles must never leak into the calendar.
await build({
  entryPoints: ['components/task-list.tsx'],
  outfile: '.wrangler/tests/task-list.mjs',
  bundle: true,
  format: 'esm',
  platform: 'node',
  packages: 'external',
  logLevel: 'silent',
});
const { TaskSection } = await import(
  pathToFileURL(resolve('.wrangler/tests/task-list.mjs')).href
);
const markup = renderToStaticMarkup(
  React.createElement(TaskSection, {
    week: '2026-09-14',
    date: '2026-09-14',
    tasks: tasks.map((t) =>
      t.id === 'a' ? { ...t, notes: 'Description' } : t,
    ),
    onAdd() {},
    toggle() {},
    open() {},
    plan: null,
    draggedIds: new Set(),
    imageTaskIds: new Set(['a']),
  }),
);
assert(markup.includes('1 of 2 subtasks complete, 1 remaining'));
assert(markup.includes('Has notes'));
assert(markup.includes('Has images'));
assert(!markup.includes('data-task-id="child"'));
assert(!markup.includes('data-task-id="remaining"'));
assert(markup.indexOf('task-body') < markup.indexOf('complete-hitbox'));
// Exercise the fresh schema, retained notes/images, and one-level constraints.
const db = new DatabaseSync(':memory:');
db.exec('PRAGMA foreign_keys = ON');
db.exec(readFileSync('drizzle/0000_initial.sql', 'utf8'));
for (const table of [
  'tasks',
  'task_images',
  'user',
  'session',
  'account',
  'verification',
  'rate_limit',
])
  assert(
    db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?")
      .get(table),
  );
const insert = db.prepare(
  "INSERT INTO tasks(id,week,parent_id,title,notes,created_at,updated_at) VALUES(?,'someday',?,?,?,'now','now')",
);
insert.run('root', null, 'Root', 'Keep notes');
insert.run('child', 'root', 'Child', '');
db.exec(
  "INSERT INTO task_images(id,task_id,name,mime,size,created_at) VALUES('image','child','photo','image/png',123,'now')",
);
assert.equal(
  db.prepare("SELECT notes FROM tasks WHERE id='root'").get().notes,
  'Keep notes',
);
assert.equal(
  db.prepare('SELECT task_id FROM task_images').get().task_id,
  'child',
);
assert.equal(
  db.prepare("SELECT assigned_date FROM tasks WHERE id='root'").get()
    .assigned_date,
  null,
);
assert.throws(() => insert.run('too-deep', 'child', 'No', ''), /Subtasks/);
assert.throws(
  () => db.exec("UPDATE tasks SET parent_id='child' WHERE id='root'"),
  /Subtasks/,
);
db.exec("DELETE FROM tasks WHERE id='root'");
assert.equal(db.prepare('SELECT COUNT(*) AS n FROM tasks').get().n, 0);
db.close();
console.log(
  'PASS: day and Someday drops, subtask reordering, hidden children, progress/attachment indicators, right-side completion, initial schema, and database nesting limits.',
);
