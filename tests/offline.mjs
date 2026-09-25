import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
await build({
  entryPoints: ['lib/offline.ts'],
  outfile: '.wrangler/tests/offline.mjs',
  bundle: true,
  format: 'esm',
  platform: 'node',
  logLevel: 'silent',
});
let online = false;
Object.defineProperty(globalThis, 'navigator', {
  value: {
    get onLine() {
      return online;
    },
    locks: { request: async (_name, _options, run) => run({}) },
  },
  configurable: true,
});
globalThis.window = new EventTarget();
const offline = await import(
  pathToFileURL(resolve('.wrangler/tests/offline.mjs')).href
);
const {
  rememberOwner,
  readOffline,
  offlineFetch,
  materialize,
  syncOffline,
  retryOffline,
  imageBlob,
  clearOffline,
} = offline;
const task = (id, parentId = null) => ({
  id,
  parentId,
  title: id,
  week: '2026-09-14',
  assignedDate: null,
  notes: '',
  color: 'none',
  position: 1024,
  collapsed: 0,
  completedAt: null,
  completedDate: null,
  revision: 0,
  createdAt: '2026-09-15T00:00:00Z',
  updatedAt: '2026-09-15T00:00:00Z',
});
const send = (path, method, body) =>
  offlineFetch(path, { method, body: JSON.stringify(body) });
await rememberOwner('owner@todo.test');
await send('/api/tasks', 'POST', task('root'));
await send('/api/tasks', 'POST', task('child', 'root'));
await send('/api/tasks/child', 'PATCH', {
  title: 'Offline nested edit',
  completed: true,
  completedDate: '2026-09-15',
});
const blob = new Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], {
  type: 'image/png',
});
const image = (
  await (
    await offlineFetch('/api/tasks/root/images?name=offline.png', {
      method: 'POST',
      body: blob,
    })
  ).json()
).image;
assert.equal((await imageBlob(image.id)).size, blob.size);
assert.equal((await readOffline()).jobs.length, 4);
const restarted = await import(
  pathToFileURL(resolve('.wrangler/tests/offline.mjs')).href + '?restart'
);
assert.equal(
  restarted
    .materialize(await restarted.readOffline())
    .tasks.find((t) => t.id === 'child').title,
  'Offline nested edit',
);
assert.equal(
  restarted
    .materialize(await restarted.readOffline())
    .tasks.find((t) => t.id === 'child').completedDate,
  '2026-09-15',
);
await assert.rejects(clearOffline);
let remote = [],
  images = [],
  attempts = [],
  lostAck = true,
  gatewayError = true;
globalThis.fetch = async (path, init = {}) => {
  attempts.push([path, init.method || 'GET']);
  if (gatewayError) {
    gatewayError = false;
    return new Response('Gateway unavailable', { status: 503 });
  }
  const data =
    init.body instanceof Blob ? null : init.body ? JSON.parse(init.body) : null;
  const id = path.split('/')[3]?.split('?')[0];
  if (path === '/api/tasks?all=1')
    return Response.json({ tasks: remote, images });
  if (init.method === 'POST' && path === '/api/tasks') {
    if (!remote.some((t) => t.id === data.id)) remote.push(data);
    if (lostAck) {
      lostAck = false;
      throw new TypeError('Connection lost after commit');
    }
    return Response.json({ task: remote.find((t) => t.id === data.id) });
  }
  if (init.method === 'PATCH') {
    const previous = remote.find((t) => t.id === id);
    if (previous.revision !== data.revision)
      return Response.json(
        { error: 'Conflict', task: previous },
        { status: 409 },
      );
    const next = {
      ...previous,
      ...data,
      revision: previous.revision + 1,
      completedAt: data.completed ? '2026-09-15T00:00:00Z' : null,
    };
    remote = remote.map((t) => (t.id === id ? next : t));
    return Response.json({ task: next, tasks: [next] });
  }
  if (init.method === 'POST' && path.includes('/images')) {
    images = [{ ...image, taskId: 'root' }];
    return Response.json({ image });
  }
  if (init.method === 'DELETE') {
    remote = remote.filter((t) => t.id !== id);
    return Response.json({ deleted: id });
  }
  throw new Error('Unexpected request ' + path);
};
online = true;
await syncOffline();
assert.equal(
  (await readOffline()).error,
  '',
  'HTML gateway errors must retry automatically',
);
assert.match((await readOffline()).syncError, /retry automatically/);
await syncOffline();
assert.equal(
  (await readOffline()).jobs.length,
  4,
  'Lost acknowledgement keeps durable job',
);
await syncOffline();
assert.equal((await readOffline()).jobs.length, 0);
assert.equal((await readOffline()).syncError, '');
assert.equal(remote.length, 2, 'Retried create is not duplicated');
assert.equal((await readOffline()).hydrated, true);
assert.equal((await readOffline()).images.length, 1);
online = false;
await send('/api/tasks/root', 'PATCH', { notes: 'My local notes' });
remote = remote.map((t) =>
  t.id === 'root' ? { ...t, title: 'Changed on phone', revision: 4 } : t,
);
online = true;
await syncOffline();
assert.equal((await readOffline()).conflict.revision, 4);
assert.equal(
  materialize(await readOffline()).tasks.find((t) => t.id === 'root').notes,
  'My local notes',
);
await syncOffline();
assert.equal(
  (await readOffline()).jobs.length,
  1,
  'Conflict never overwrites silently',
);
await retryOffline(true);
assert.equal(
  remote.find((t) => t.id === 'root').title,
  'Changed on phone',
  'Rebase retains unrelated remote fields',
);
assert.equal(remote.find((t) => t.id === 'root').notes, 'My local notes');
assert.equal((await readOffline()).jobs.length, 0);
online = false;
await send('/api/tasks/root', 'PATCH', { week: '2026-09-21' });
const local = materialize(await readOffline());
assert(local.tasks.every((t) => t.week === '2026-09-21'));
await send('/api/tasks/root', 'DELETE');
assert.equal(materialize(await readOffline()).tasks.length, 0);
assert.equal(materialize(await readOffline()).images.length, 0);
online = true;
await syncOffline();
assert.equal((await readOffline()).jobs.length, 0);
await clearOffline();
assert.equal((await readOffline()).email, '');
assert.equal((await readOffline()).tasks.length, 0);
assert.equal(await imageBlob(image.id), undefined);
console.log(
  'PASS: durable offline reload, nested edits and completion, image blobs, lost-ack replay, conflict preservation and explicit rebase, subtree moves/deletion, sign-out guard.',
);
