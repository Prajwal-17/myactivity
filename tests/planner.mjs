import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import React from 'react';
import { create, act } from 'react-test-renderer';
import { visibleTasks } from '../lib/tasks.ts';

// Exercise React state and local persistence ordering. The durable transport is tested separately.
await build({
  entryPoints: ['hooks/use-planner.ts'],
  outfile: '.wrangler/tests/use-planner.mjs',
  bundle: true,
  format: 'esm',
  platform: 'node',
  external: ['react'],
  logLevel: 'silent',
  plugins: [
    {
      name: 'local-transport',
      setup(build) {
        build.onResolve({ filter: /lib\/offline$/ }, () => ({
          path: 'transport',
          namespace: 'test',
        }));
        build.onLoad({ filter: /.*/, namespace: 'test' }, () => ({
          contents:
            'export const offlineFetch = (...args) => globalThis.fetch(...args); export const watchOffline = () => () => {}; export const undoOffline = async () => false;',
          loader: 'js',
        }));
      },
    },
  ],
});
const { usePlanner } = await import(
  pathToFileURL(resolve('.wrangler/tests/use-planner.mjs')).href
);
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const originalFetch = globalThis.fetch;
const week = '2026-09-14',
  nextWeek = '2026-09-21';
const task = (overrides = {}) => ({
  id: 'parent',
  title: 'Original',
  week,
  parentId: null,
  position: 1024,
  notes: '',
  color: 'none',
  collapsed: 0,
  completedAt: null,
  completedDate: null,
  revision: 0,
  createdAt: '2026-09-14T00:00:00Z',
  updatedAt: '2026-09-14T00:00:00Z',
  ...overrides,
});
async function setup(refreshDuringLoad = false) {
  const requests = [];
  let latest, renderer;
  globalThis.window = new EventTarget();
  globalThis.document = Object.assign(new EventTarget(), {
    visibilityState: 'visible',
    activeElement: { tagName: 'BODY' },
  });
  globalThis.fetch = (url, options = {}) =>
    new Promise((resolve, reject) =>
      requests.push({ url, options, resolve, reject }),
    );
  function Probe({ selectedWeek }) {
    latest = usePlanner(selectedWeek);
    return null;
  }
  await act(async () => {
    renderer = create(React.createElement(Probe, { selectedWeek: week }));
  });
  const reply = async (index, data, status = 200) => {
    await act(async () => {
      requests[index].resolve(
        new Response(JSON.stringify(data), {
          status,
          headers: { 'content-type': 'application/json' },
        }),
      );
    });
  };
  if (refreshDuringLoad) {
    await act(async () =>
      document.dispatchEvent(new Event('visibilitychange')),
    );
    await reply(1, { tasks: [task()] });
    assert.equal(
      latest.loading,
      false,
      'A background refresh that wins the initial load must dismiss loading',
    );
  }
  await reply(0, { tasks: [task()] });
  return {
    requests,
    get current() {
      return latest;
    },
    reply,
    change: async (fn) => act(async () => fn(latest)),
    refresh: async () =>
      act(async () => document.dispatchEvent(new Event('visibilitychange'))),
    navigate: async (selectedWeek) =>
      act(async () =>
        renderer.update(React.createElement(Probe, { selectedWeek })),
      ),
    close: async () => act(async () => renderer.unmount()),
  };
}
try {
  const p = await setup();
  await p.refresh();
  assert.equal(p.requests.length, 2);
  assert.equal(
    p.current.loading,
    false,
    'background refresh must not unmount editors',
  );
  await p.change((x) => x.patch('parent', { title: 'Local edit' }));
  assert.equal(p.requests[2].options.method, 'PATCH');
  await p.reply(2, { task: task({ title: 'Local edit', revision: 1 }) });
  await p.reply(1, { tasks: [task()] });
  assert.equal(
    p.current.tasks[0].title,
    'Local edit',
    'late refresh cannot replace an edit, even after its save completed',
  );
  await p.change((x) => x.patch('parent', { notes: 'New notes' }));
  assert.equal(
    JSON.parse(p.requests[3].options.body).revision,
    1,
    'late refresh cannot rewind revisions',
  );
  await p.reply(3, {
    task: task({ title: 'Local edit', notes: 'New notes', revision: 2 }),
  });
  document.activeElement = { tagName: 'TEXTAREA' };
  await p.refresh();
  assert.equal(p.requests.length, 4, 'focused drafts must not be refreshed');
  document.activeElement = { tagName: 'BODY' };
  await p.refresh();
  await p.navigate(nextWeek);
  await p.reply(5, {
    tasks: [task({ id: 'next', week: nextWeek, title: 'Next week' })],
  });
  await p.reply(4, { tasks: [task()] });
  assert.equal(
    p.current.tasks[0].title,
    'Next week',
    'an older week cannot replace the selected week',
  );
  await p.close();

  const q = await setup();
  await q.change((x) => x.patch('parent', { title: 'My edit' }));
  await q.reply(
    1,
    {
      error: 'Review your edits, then Retry.',
      task: task({ title: 'Other device', revision: 1 }),
    },
    409,
  );
  assert.match(q.current.error, /Retry/);
  await q.change((x) => x.patch('parent', { title: 'Revised edit' }));
  await q.change((x) => x.patch('parent', { notes: 'Keep these notes' }));
  await act(async () => window.dispatchEvent(new Event('online')));
  assert.equal(
    q.requests.length,
    2,
    'new edits and reconnecting must not implicitly accept a conflict',
  );
  assert.equal(q.current.tasks[0].title, 'Revised edit');
  await q.change((x) => x.retry());
  const retry = JSON.parse(q.requests[2].options.body);
  assert.equal(retry.revision, 1);
  assert.equal(retry.title, 'Revised edit');
  assert.equal(retry.notes, 'Keep these notes');
  await q.reply(2, {
    task: task({ title: retry.title, notes: retry.notes, revision: 2 }),
  });
  assert.equal(q.current.hasPending(), false);
  assert.equal(q.current.error, '');
  await q.close();

  const pasted = await setup();
  await pasted.change((x) =>
    assert.throws(() => x.paste('- Valid\n- ' + 'x'.repeat(501)), /500/),
  );
  assert.equal(
    pasted.requests.length,
    1,
    'invalid clipboard must not create partial tasks',
  );
  let imported;
  await pasted.change((x) => {
    imported = x.paste('- [ ] Release\n  - [x] Tests\n- Notes', 'parent', week);
  });
  assert.equal(
    pasted.current.tasks.find((t) => t.id === imported[1]).parentId,
    'parent',
  );
  assert.equal(
    pasted.current.tasks.find((t) => t.id === imported[2]).parentId,
    'parent',
  );
  assert.ok(pasted.current.tasks.find((t) => t.id === imported[1]).completedAt);
  assert.equal(
    pasted.requests.length,
    2,
    'paste requests are serialized with parents first',
  );
  const release = JSON.parse(pasted.requests[1].options.body);
  assert.equal(release.title, 'Release');
  await pasted.reply(1, { task: { ...release, revision: 0 } });
  const tests = JSON.parse(pasted.requests[2].options.body);
  assert.equal(tests.parentId, 'parent');
  await pasted.reply(2, { error: 'Offline' }, 503);
  assert.equal(
    pasted.current.tasks.length,
    4,
    'failed imports stay visible for retry',
  );
  await pasted.change((x) => x.retry());
  assert.equal(
    JSON.parse(pasted.requests[3].options.body).id,
    tests.id,
    'retry uses the same ID, preventing duplicates',
  );
  await pasted.reply(3, { task: { ...tests, revision: 0 } });
  assert.equal(JSON.parse(pasted.requests[4].options.body).completed, true);
  await pasted.reply(4, { task: { ...tests, revision: 1 } });
  const notes = JSON.parse(pasted.requests[5].options.body);
  await pasted.reply(5, { task: { ...notes, revision: 0 } });
  assert.equal(pasted.current.hasPending(), false);
  await pasted.close();

  const parent = task({
      completedAt: '2026-09-14T12:00:00Z',
      completedDate: '2026-09-14',
    }),
    child = task({ id: 'child', parentId: 'parent' }),
    done = task({
      id: 'done',
      completedAt: '2026-09-14T12:00:00Z',
      completedDate: '2026-09-14',
    });
  assert.deepEqual(
    visibleTasks([parent, child, done], true).map((r) => [r.task.id, r.depth]),
    [
      ['parent', 0],
      ['child', 1],
    ],
    'unfinished children retain completed parent context',
  );
  assert.equal(visibleTasks([parent, done], true).length, 0);
  const initialRace = await setup(true);
  await initialRace.close();
  console.log(
    'PASS: initial-load refresh race, stale refresh protection, stable editors, focused draft protection, week navigation races, explicit conflict retry, queued edit coalescing, and unfinished subtask visibility.',
  );
} finally {
  globalThis.fetch = originalFetch;
  delete globalThis.window;
  delete globalThis.document;
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
}
