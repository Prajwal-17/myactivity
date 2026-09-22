import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import { load } from './load.mjs';
Object.defineProperty(globalThis, 'navigator', {
  value: { onLine: false },
  configurable: true,
});
const offline = await load('lib/offline.ts');
const { newTask, emptySnapshot } = await load('lib/core/types.ts');
const { applyCommand, checkExpected } = await load('lib/core/engine.ts');
await offline.rememberOwner('owner@example.test');
await offline.enqueue({
  type: 'task.create',
  task: newTask('Offline survives reload', { id: 'offline-task' }),
});
let stored = await offline.readOffline();
assert.equal(stored.operations.length, 1);
assert.equal(
  offline.materialize(stored).tasks[0].title,
  'Offline survives reload',
);
const reloaded = await load('lib/offline.ts');
assert.equal(
  reloaded.materialize(await reloaded.readOffline()).tasks.length,
  1,
);
const blob = new Blob(['image-test'], { type: 'image/png' });
await offline.queueUpload('image-test', blob);
assert.equal((await offline.readBlob('image-test')).size, 10);
let server = emptySnapshot(),
  calls = 0,
  expired = false,
  failAfterCommit = true;
const receipts = new Set();
globalThis.fetch = async (url, options) => {
  if (expired) return Response.json({ error: 'Sign in' }, { status: 401 });
  if (url === '/api/v2/sync') return Response.json(server);
  if (url.startsWith('/api/v2/images/'))
    return Response.json({ id: 'image-test' });
  calls++;
  const op = JSON.parse(options.body);
  if (!receipts.has(op.id)) {
    const r = applyCommand(server, op.command, op.at, op.id);
    if (!checkExpected(op, r.changes))
      return Response.json(
        { snapshot: server, conflict: true },
        { status: 409 },
      );
    server = r.snapshot;
    receipts.add(op.id);
  }
  if (failAfterCommit) {
    failAfterCommit = false;
    throw new Error('Connection lost after commit');
  }
  return Response.json({ snapshot: server });
};
navigator.onLine = true;
await offline.syncOffline();
assert.equal((await offline.readOffline()).operations.length, 1);
await offline.syncOffline();
stored = await offline.readOffline();
assert.equal(stored.operations.length, 0);
assert.equal(server.tasks.length, 1);
assert.equal(stored.uploads.length, 0);
assert(calls >= 2);
navigator.onLine = false;
await offline.enqueue({
  type: 'task.patch',
  ids: ['offline-task'],
  patch: { title: 'Local edit' },
});
server = applyCommand(
  server,
  {
    type: 'task.patch',
    ids: ['offline-task'],
    patch: { title: 'Other device' },
  },
  new Date().toISOString(),
  'remote-mutation',
).snapshot;
navigator.onLine = true;
await offline.syncOffline();
stored = await offline.readOffline();
assert(stored.conflict);
assert.equal(offline.materialize(stored).tasks[0].title, 'Local edit');
await offline.resolveConflict(true);
await offline.syncOffline();
assert.equal(server.tasks[0].title, 'Local edit');
navigator.onLine = false;
await offline.enqueue({
  type: 'task.patch',
  ids: ['offline-task'],
  patch: { title: 'Another local edit' },
});
server = applyCommand(
  server,
  {
    type: 'task.patch',
    ids: ['offline-task'],
    patch: { title: 'Keep server' },
  },
  new Date().toISOString(),
  'remote-two',
).snapshot;
navigator.onLine = true;
await offline.syncOffline();
await offline.resolveConflict(false);
await offline.syncOffline();
assert.equal(
  offline.materialize(await offline.readOffline()).tasks[0].title,
  'Keep server',
);
expired = true;
await offline.syncOffline();
assert.equal((await offline.readOffline()).authRequired, true);
assert.equal(offline.materialize(await offline.readOffline()).tasks.length, 1);
expired = false;
await offline.syncOffline();
assert.equal((await offline.readOffline()).authRequired, false);
console.log(
  'Offline: durable reload, images, interrupted response/retry, keep-local/use-server conflicts and expired session preservation passed.',
);
