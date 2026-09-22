import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFile } from 'node:fs/promises';
import { load } from './load.mjs';
const { mutate, readSnapshot } = await load('app/api/_lib/store.ts');
const { prepareOperation } = await load('lib/core/engine.ts');
const { newTask } = await load('lib/core/types.ts');
const { verifyRequest, readBytes } = await load('app/api/_lib/http.ts');
const sqlite = new DatabaseSync(':memory:');
for (const file of ['0000_fresh.sql', '0001_defaults.sql'])
  sqlite.exec(await readFile(`drizzle-v2/${file}`, 'utf8'));
let injectFailure = false,
  race = false;
function statement(sql, values = []) {
  return {
    bind(...v) {
      return statement(sql, v);
    },
    async first() {
      return sqlite.prepare(sql).get(...values) ?? null;
    },
    async all() {
      return { results: sqlite.prepare(sql).all(...values) };
    },
    sql,
    values,
  };
}
const db = {
  prepare: statement,
  async batch(statements) {
    if (race && statements[0].sql.startsWith('UPDATE state_meta')) {
      sqlite.exec('UPDATE state_meta SET revision=revision+1');
      race = false;
    }
    sqlite.exec('BEGIN');
    try {
      const result = statements.map((s, i) => {
        if (injectFailure && i === 4) throw new Error('injected write failure');
        if (s.sql.startsWith('SELECT'))
          return { results: sqlite.prepare(s.sql).all(...s.values) };
        sqlite.prepare(s.sql).run(...s.values);
        return { results: [] };
      });
      sqlite.exec('COMMIT');
      return result;
    } catch (e) {
      sqlite.exec('ROLLBACK');
      throw e;
    }
  },
};
const initial = await readSnapshot(db);
assert.equal(initial.lists[0].id, 'inbox');
const operation = prepareOperation(initial, {
  type: 'task.create',
  task: newTask('Atomic parent', { id: 'parent' }),
}).operation;
const first = await mutate(db, operation);
assert.equal(first.snapshot.tasks.length, 1);
const duplicate = await mutate(db, operation);
assert.equal(duplicate.duplicate, true);
assert.equal(duplicate.snapshot.revision, 1);
await assert.rejects(
  () =>
    mutate(db, {
      ...operation,
      command: {
        ...operation.command,
        task: { ...operation.command.task, title: 'different' },
      },
    }),
  /already used/,
);
let s = await readSnapshot(db);
let op = prepareOperation(s, {
  type: 'task.create',
  task: newTask('Atomic child', { id: 'child', parentId: 'parent' }),
}).operation;
await mutate(db, op);
s = await readSnapshot(db);
op = prepareOperation(s, {
  type: 'task.status',
  ids: ['parent'],
  status: 'completed',
}).operation;
injectFailure = true;
await assert.rejects(() => mutate(db, op), /injected/);
injectFailure = false;
s = await readSnapshot(db);
assert(s.tasks.every((t) => t.status === 'open'));
assert.equal(s.revision, 2);
assert.equal(
  sqlite.prepare('SELECT COUNT(*) AS n FROM mutation_receipts').get().n,
  2,
);
race = true;
const raced = await mutate(db, op);
assert.equal(raced.conflict, true);
s = await readSnapshot(db);
assert(s.tasks.every((t) => t.status === 'open'));
assert.equal(
  sqlite.prepare('SELECT COUNT(*) AS n FROM mutation_guard').get().n,
  0,
);
const stale = prepareOperation(s, {
  type: 'task.patch',
  ids: ['parent'],
  patch: { title: 'stale device' },
}).operation;
await mutate(
  db,
  prepareOperation(s, {
    type: 'task.patch',
    ids: ['parent'],
    patch: { title: 'newer device' },
  }).operation,
);
const conflict = await mutate(db, stale);
assert.equal(conflict.conflict, true);
assert.equal(
  conflict.snapshot.tasks.find((t) => t.id === 'parent').title,
  'newer device',
);
assert.throws(
  () =>
    verifyRequest(
      new Request('https://todo.example/api/v2/mutations', {
        method: 'POST',
        headers: {
          origin: 'https://attacker.example',
          'content-type': 'application/json',
        },
        body: '{}',
      }),
    ),
  /another site/,
);
await assert.rejects(
  () =>
    readBytes(
      new Request('https://todo.example', { method: 'POST', body: '123456' }),
      3,
    ),
  /too large/,
);
await assert.rejects(
  () => mutate(db, { ...operation, version: 1 }),
  /Invalid versioned/,
);
console.log(
  'API: fresh schema, mutation receipts, duplicate retry, CAS race rollback, atomic parent/child failure, conflict and request validation passed.',
);
sqlite.close();

const { isOwner } = await load('lib/owner.ts');
assert.equal(isOwner(null, 'owner@example.test'), false);
assert.equal(
  isOwner(
    { email: 'intruder@example.test', emailVerified: true },
    'owner@example.test',
  ),
  false,
);
assert.equal(
  isOwner(
    { email: 'owner@example.test', emailVerified: false },
    'owner@example.test',
  ),
  false,
);
assert.equal(
  isOwner(
    { email: 'OWNER@example.test', emailVerified: true },
    'owner@example.test',
  ),
  true,
);
console.log(
  'Owner access: missing, unverified and non-owner identities rejected.',
);
