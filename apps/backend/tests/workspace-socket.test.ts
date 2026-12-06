import { spawnSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { unstable_dev, type Unstable_DevWorker } from 'wrangler';
import WebSocket from 'ws';
import { dayKey, shiftDay } from '@myactivity/shared/domain/dates';
import type { TaskListView } from '@myactivity/shared/domain/task-lists';
import {
  workspaceMessageSchema,
  workspaceSocketPath,
  type WorkspaceCommand,
  type WorkspaceMessage,
} from '@myactivity/shared/api/workspace-protocol';

let state: string;
let worker: Unstable_DevWorker | undefined;
let origin: string;
const sockets = new Set<WebSocket>();

beforeAll(async () => {
  state = await mkdtemp(join(tmpdir(), 'myactivity-worker-'));
  const config = 'dev-local/wrangler.jsonc';
  const migration = spawnSync(
    'pnpm',
    [
      'exec',
      'wrangler',
      'd1',
      'migrations',
      'apply',
      'MYACTIVITY_DB',
      '--local',
      '--config',
      config,
      '--persist-to',
      state,
    ],
    {
      env: { ...process.env, WRANGLER_SEND_METRICS: 'false' },
      encoding: 'utf8',
    },
  );
  if (migration.status !== 0)
    throw new Error(migration.stderr || migration.stdout);

  worker = await unstable_dev('src/index.ts', {
    config,
    ip: '127.0.0.1',
    port: 0,
    local: true,
    persist: true,
    persistTo: state,
    logLevel: 'error',
    experimental: {
      disableExperimentalWarning: true,
      disableDevRegistry: true,
    },
  });
  origin = 'http://127.0.0.1:' + worker.port;
}, 30_000);

afterAll(async () => {
  for (const socket of sockets) socket.terminate();
  await worker?.stop();
  if (state) await rm(state, { recursive: true, force: true });
});

async function signIn(email: string) {
  const response = await fetch(origin + '/api/auth/local', {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, native: true }),
  });
  expect(response.status).toBe(200);
  const { user, token } = (await response.json()) as {
    user: { id: string };
    token: string;
  };
  return {
    id: user.id,
    cookie: response.headers.get('Set-Cookie')!.split(';')[0],
    bearer: 'Bearer ' + token,
  };
}

function connect(account: string, headers: Record<string, string>) {
  const url = new URL('/api' + workspaceSocketPath, origin);
  url.protocol = 'ws:';
  url.searchParams.set('account', account);
  const socket = new WebSocket(url.toString(), { headers });
  sockets.add(socket);
  socket.on('close', () => sockets.delete(socket));
  socket.on('error', () => {}); // The asserting listener handles handshake errors.
  return socket;
}

function asClient(socket: WebSocket) {
  let id = 0;
  const received: WorkspaceMessage[] = [];
  socket.on('message', (message) => {
    received.push(workspaceMessageSchema.parse(JSON.parse(message.toString())));
  });
  async function take(predicate: (message: WorkspaceMessage) => boolean) {
    let index = -1;
    await expect
      .poll(() => {
        index = received.findIndex(predicate);
        return index;
      })
      .toBeGreaterThanOrEqual(0);
    return received.splice(index, 1)[0];
  }
  return {
    received,
    ready: () => take((message) => message.type === 'ready'),
    changed: () => take((message) => message.type === 'changed'),
    async call(command: WorkspaceCommand) {
      const requestId = String(++id);
      socket.send(JSON.stringify({ type: 'call', requestId, ...command }));
      const message = await take(
        (value) => value.type === 'result' && value.requestId === requestId,
      );
      if (message.type !== 'result')
        throw new Error('Expected a workspace response.');
      return message;
    },
  };
}

test('authenticated workspaces broadcast edits, retain data on reconnect, and isolate accounts', async () => {
  const alice = await signIn('alice@example.test');
  const bob = await signIn('bob@example.test');
  const aliceHeaders = { Origin: origin, Cookie: alice.cookie };
  const primarySocket = connect(alice.id, aliceHeaders);
  const primary = asClient(primarySocket);
  const peer = asClient(
    connect(alice.id, { Origin: origin, Authorization: alice.bearer }),
  );
  const other = asClient(
    connect(bob.id, { Origin: origin, Cookie: bob.cookie }),
  );
  await Promise.all([primary.ready(), peer.ready(), other.ready()]);

  expect(
    await primary.call({
      operation: 'taskCreate',
      params: {},
      body: { id: 'invalid', title: '' },
    }),
  ).toMatchObject({ status: 400 });
  expect(
    await primary.call({
      operation: 'projectCreate',
      params: {},
      body: { id: 'project', name: 'Release', color: 'blue', archived: false },
    }),
  ).toMatchObject({ status: 201 });
  await peer.changed();

  const task = {
    id: 'task',
    title: 'Ship',
    projectId: 'project',
    notes: '',
    parentId: null,
    date: null,
    time: null,
    completedAt: null,
    position: 0,
  };
  expect(
    await primary.call({
      operation: 'taskCreate',
      params: {},
      body: task,
    }),
  ).toMatchObject({ status: 201 });
  await peer.changed();
  expect(
    await primary.call({
      operation: 'taskCreate',
      params: {},
      body: task,
    }),
  ).toMatchObject({ status: 409 });
  expect(
    await other.call({ operation: 'taskGet', params: { id: 'task' } }),
  ).toMatchObject({ status: 404 });
  expect(other.received).toEqual([]);

  primarySocket.close();
  const reopened = asClient(connect(alice.id, aliceHeaders));
  await reopened.ready();
  expect(
    await reopened.call({ operation: 'taskList', params: {} }),
  ).toMatchObject({
    status: 200,
    data: { tasks: [{ id: 'task', projectId: 'project', title: 'Ship' }] },
  });

  // The legacy adapter and new sockets observe the same persisted data.
  const patched = await fetch(origin + '/api/tasks/task', {
    method: 'PATCH',
    headers: { ...aliceHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'Shipped' }),
  });
  expect(patched.status).toBe(200);
  await Promise.all([peer.changed(), reopened.changed()]);
  expect(
    await peer.call({ operation: 'taskGet', params: { id: 'task' } }),
  ).toMatchObject({
    status: 200,
    data: { task: { title: 'Shipped' } },
  });

  expect(
    (
      await fetch(origin + '/api/auth/sign-out', {
        method: 'POST',
        headers: aliceHeaders,
      })
    ).status,
  ).toBe(200);
  expect(
    await reopened.call({ operation: 'taskList', params: {} }),
  ).toMatchObject({ status: 401 });
}, 15_000);

test('task list filters agree across HTTP and WebSocket and preserve the selected task trees', async () => {
  const account = await signIn('task-lists@example.test');
  const headers = { Origin: origin, Cookie: account.cookie };
  const socket = connect(account.id, headers);
  const client = asClient(socket);
  await client.ready();

  for (const [id, archived] of [
    ['lists-active', false],
    ['lists-archived', true],
  ] as const) {
    expect(
      await client.call({
        operation: 'projectCreate',
        params: {},
        body: { id, name: id, color: 'blue', archived },
      }),
    ).toMatchObject({ status: 201 });
  }

  const today = dayKey();
  const yesterday = shiftDay(today, -1);
  const tomorrow = shiftDay(today, 1);
  const later = shiftDay(today, 14);
  const fixtures = {
    'lists-evening': { date: today, time: '18:00' },
    'lists-finished': { date: today, completedAt: `${today}T08:00:00.000Z` },
    'lists-child': { parentId: 'lists-finished' },
    'lists-earlier': {
      date: yesterday,
      completedAt: `${yesterday}T08:00:00.000Z`,
      projectId: 'lists-archived',
    },
    'lists-next': { date: tomorrow },
    'lists-finished-next': {
      date: tomorrow,
      completedAt: `${today}T07:00:00.000Z`,
    },
    'lists-later': { date: later },
    'lists-unassigned': { projectId: null },
    'lists-archived-task': { projectId: 'lists-archived' },
    'lists-unassigned-today': { projectId: null, date: today },
    'lists-project-undated': {},
    'lists-project-marked-anytime': { undatedList: 'anytime' },
    'lists-anytime': { projectId: null, undatedList: 'anytime' },
    'lists-someday': { projectId: null, undatedList: 'someday' },
  };
  for (const [position, [id, fields]] of Object.entries(fixtures).entries()) {
    expect(
      await client.call({
        operation: 'taskCreate',
        params: {},
        body: {
          id,
          title: id,
          projectId: 'lists-active',
          notes: '',
          parentId: null,
          date: null,
          time: null,
          completedAt: null,
          position,
          ...fields,
        },
      }),
    ).toMatchObject({ status: 201 });
  }

  const cases: { view: TaskListView; date?: string; ids: string[] }[] = [
    { view: 'inbox', ids: ['lists-unassigned'] },
    {
      view: 'today',
      ids: ['lists-evening', 'lists-unassigned-today'],
    },
    { view: 'upcoming', ids: ['lists-next', 'lists-later'] },
    { view: 'upcoming', date: later, ids: ['lists-later'] },
    { view: 'anytime', ids: ['lists-anytime'] },
    { view: 'someday', ids: ['lists-someday'] },
    {
      view: 'all',
      ids: [
        'lists-evening',
        'lists-finished',
        'lists-child',
        'lists-next',
        'lists-finished-next',
        'lists-later',
        'lists-unassigned',
        'lists-unassigned-today',
        'lists-project-undated',
        'lists-project-marked-anytime',
        'lists-anytime',
        'lists-someday',
      ],
    },
    {
      view: 'logbook',
      ids: [
        'lists-finished',
        'lists-child',
        'lists-finished-next',
        'lists-earlier',
      ],
    },
    { view: 'trash', ids: [] },
  ];
  for (const { view, date, ids } of cases) {
    const query = new URLSearchParams({ view, ...(date ? { date } : {}) });
    const response = await fetch(`${origin}/api/tasks?${query}`, { headers });
    expect(response.status).toBe(200);
    const data = (await response.json()) as { tasks: { id: string }[] };
    expect(data.tasks.map(({ id }) => id)).toEqual(ids);
    expect(
      await client.call({ operation: 'taskList', params: { view, date } }),
    ).toMatchObject({ status: 200, data });
  }

  for (const query of [
    'view=unknown',
    'view=upcoming&date=2026-02-30',
    'view=logbook&date=2026-12-03',
  ]) {
    expect(
      (await fetch(`${origin}/api/tasks?${query}`, { headers })).status,
    ).toBe(400);
  }
  const other = await signIn('empty-task-lists@example.test');
  const isolated = await fetch(`${origin}/api/tasks?view=logbook`, {
    headers: { Origin: origin, Cookie: other.cookie },
  });
  expect(await isolated.json()).toMatchObject({
    tasks: [],
    hasAttachments: {},
  });
  socket.close();
}, 20_000);

test('the upgrade rejects anonymous, wrong-account, and cross-origin clients', async () => {
  const account = await signIn('origin@example.test');
  const cases = [
    [account.id, { Origin: origin }, 401],
    ['different-account', { Origin: origin, Cookie: account.cookie }, 401],
    [
      account.id,
      { Origin: 'https://unrelated.example', Cookie: account.cookie },
      403,
    ],
    [account.id, { Cookie: account.cookie }, 403],
  ] as const;
  for (const [id, headers, status] of cases) {
    const socket = connect(id, headers);
    const code = await new Promise<number | undefined>((resolve) => {
      socket.once('unexpected-response', (_request, response) => {
        response.resume();
        socket.terminate();
        resolve(response.statusCode);
      });
    });
    expect(code).toBe(status);
  }
}, 15_000);

test('retired workspace routes and commands are unavailable', async () => {
  const account = await signIn('retired-routes@example.test');
  const headers = { Origin: origin, Cookie: account.cookie };
  for (const path of ['/api/writing', '/api/weeks/2026-11-30']) {
    const response = await fetch(origin + path, { headers });
    expect(response.status).toBe(404);
  }
  for (const command of [
    { operation: 'writingList', params: {} },
    { operation: 'weekGet', params: { id: '2026-11-30' } },
  ]) {
    const socket = connect(account.id, headers);
    await asClient(socket).ready();
    const closed = new Promise<number>((resolve) =>
      socket.once('close', resolve),
    );
    socket.send(JSON.stringify({ type: 'call', requestId: '1', ...command }));
    await expect(closed).resolves.toBe(1008);
  }
});

test('Trash retains task trees and files, restores by destination, and purges only the owner’s trash', async () => {
  const account = await signIn('task-trash@example.test');
  const other = await signIn('other-trash@example.test');
  const headers = { Origin: origin, Cookie: account.cookie };
  const socket = connect(account.id, headers);
  const client = asClient(socket);
  await client.ready();

  const put = (id: string, parentId: string | null) =>
    client.call({
      operation: 'taskCreate',
      params: {},
      body: {
        id,
        parentId,
        title: id,
        notes: 'Saved notes',
        date: dayKey(),
        time: '18:00',
        completedAt: null,
        projectId: null,
        position: 10,
      },
    });
  for (const [id, parent] of [
    ['trash-root', null],
    ['trash-child', 'trash-root'],
    ['trash-separate', 'trash-root'],
    ['trash-keep', null],
  ] as const) {
    expect(await put(id, parent)).toMatchObject({ status: 201 });
  }
  const uploaded = await fetch(
    origin + '/api/tasks/trash-child/attachments?filename=notes.txt',
    {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'text/plain' },
      body: 'saved file',
    },
  );
  expect(uploaded.status).toBe(201);
  const { attachment } = (await uploaded.json()) as {
    attachment: { id: string };
  };
  // Retrying the same staged upload after a lost response must not create a duplicate.
  const uploadId = 'a3b0c08a-12da-4cf4-88f3-e0c78b84d7fb';
  const stagedUrl =
    origin +
    '/api/tasks/trash-child/attachments?filename=retry.txt&uploadId=' +
    uploadId;
  const retryUpload = () =>
    fetch(stagedUrl, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'text/plain' },
      body: 'retry file',
    });
  const first = await retryUpload();
  expect(first.status).toBe(201);
  const second = await retryUpload();
  expect(second.status).toBe(200);
  expect(await second.json()).toMatchObject({ attachment: { id: uploadId } });
  const listed = await fetch(origin + '/api/tasks/trash-child/attachments', {
    headers,
  });
  const files = (await listed.json()) as { attachments: { id: string }[] };
  expect(files.attachments.filter((file) => file.id === uploadId)).toHaveLength(
    1,
  );
  const concurrentId = 'f7d2518e-e0ba-4953-aace-e4c4adf06521';
  const simultaneous = () =>
    fetch(
      origin +
        '/api/tasks/trash-child/attachments?filename=parallel.txt&uploadId=' +
        concurrentId,
      {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'text/plain' },
        body: 'parallel file',
      },
    );
  const responses = await Promise.all([simultaneous(), simultaneous()]);
  expect(responses.map((response) => response.status).sort()).toEqual([
    200, 201,
  ]);
  const download = await fetch(
    origin + '/api/attachments/' + concurrentId + '/download',
    { headers },
  );
  expect(download.status).toBe(200);
  expect(await download.text()).toBe('parallel file');

  const trash = () =>
    client.call({ operation: 'taskList', params: { view: 'trash' } });
  const remove = (id: string) =>
    client.call({ operation: 'taskDelete', params: { id } });
  expect(await remove('trash-separate')).toMatchObject({ status: 200 });
  expect(await remove('trash-root')).toMatchObject({ status: 200 });
  expect(
    await client.call({ operation: 'taskList', params: {} }),
  ).toMatchObject({
    status: 200,
    data: { tasks: [{ id: 'trash-keep' }] },
  });
  const contents = await trash();
  expect(contents).toMatchObject({
    status: 200,
    data: {
      hasAttachments: { 'trash-child': true },
      tasks: expect.arrayContaining([
        expect.objectContaining({
          id: 'trash-root',
          notes: 'Saved notes',
          date: dayKey(),
          time: '18:00',
        }),
        expect.objectContaining({
          id: 'trash-child',
          parentId: 'trash-root',
          deletedAt: null,
        }),
        expect.objectContaining({ id: 'trash-separate', parentId: null }),
      ]),
    },
  });
  const { tasks } = contents.data as {
    tasks: { id: string; deletedAt: string }[];
  };
  const target = {
    destination: 'inbox',
    deletedAt: tasks.find(({ id }) => id === 'trash-root')!.deletedAt,
  };
  const otherHeaders = { Origin: origin, Cookie: other.cookie };
  const foreign = await fetch(origin + '/api/tasks/trash-root/restore', {
    method: 'POST',
    headers: { ...otherHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify(target),
  });
  expect(foreign.status).toBe(404);
  expect(
    await client.call({
      operation: 'taskRestore',
      params: { id: 'trash-root' },
      body: target,
    }),
  ).toMatchObject({ status: 200 });
  expect(
    await client.call({ operation: 'taskList', params: { view: 'inbox' } }),
  ).toMatchObject({
    status: 200,
    data: {
      tasks: [
        expect.objectContaining({
          id: 'trash-root',
          date: null,
          time: null,
          notes: 'Saved notes',
        }),
        expect.objectContaining({ id: 'trash-child', parentId: 'trash-root' }),
      ],
    },
  });
  const file = () =>
    fetch(origin + '/api/attachments/' + attachment.id + '/download', {
      headers,
    });
  expect(await (await file()).text()).toBe('saved file');
  expect(await trash()).toMatchObject({
    data: { tasks: [{ id: 'trash-separate' }] },
  });
  const separateDeletedAt = tasks.find(
    ({ id }) => id === 'trash-separate',
  )!.deletedAt;
  expect(
    await client.call({
      operation: 'taskRestore',
      params: { id: 'trash-separate' },
      body: { destination: 'original', deletedAt: '2000-01-01T00:00:00.000Z' },
    }),
  ).toMatchObject({ status: 409 });
  expect(
    await client.call({
      operation: 'taskRestore',
      params: { id: 'trash-separate' },
      body: { destination: 'original', deletedAt: separateDeletedAt },
    }),
  ).toMatchObject({ status: 200 });
  expect(
    await client.call({
      operation: 'taskGet',
      params: { id: 'trash-separate' },
    }),
  ).toMatchObject({
    data: { task: { parentId: 'trash-root', time: '18:00' } },
  });
  expect(
    await client.call({
      operation: 'projectCreate',
      params: {},
      body: { id: 'trash-project', name: 'Recovered tasks', color: 'blue' },
    }),
  ).toMatchObject({ status: 201 });
  expect(await remove('trash-root')).toMatchObject({ status: 200 });
  const deleted = (await trash()).data as {
    tasks: { id: string; deletedAt: string }[];
  };
  expect(
    await client.call({
      operation: 'taskRestore',
      params: { id: 'trash-root' },
      body: {
        destination: 'project',
        projectId: 'trash-project',
        deletedAt: deleted.tasks.find(({ id }) => id === 'trash-root')!
          .deletedAt,
      },
    }),
  ).toMatchObject({ status: 200 });
  expect(
    await client.call({
      operation: 'taskList',
      params: { projectId: 'trash-project' },
    }),
  ).toMatchObject({
    data: {
      tasks: expect.arrayContaining([
        expect.objectContaining({
          id: 'trash-root',
          projectId: 'trash-project',
        }),
        expect.objectContaining({
          id: 'trash-child',
          parentId: 'trash-root',
          projectId: 'trash-project',
        }),
      ]),
    },
  });
  expect(
    await client.call({
      operation: 'taskUpdate',
      params: { id: 'trash-root' },
      body: { date: dayKey(), time: '18:00' },
    }),
  ).toMatchObject({ status: 200 });
  expect(await remove('trash-root')).toMatchObject({ status: 200 });
  const trashedProjectTasks = (await trash()).data as {
    tasks: { id: string; deletedAt: string }[];
  };
  expect(
    await client.call({
      operation: 'taskRestore',
      params: { id: 'trash-root' },
      body: {
        destination: 'anytime',
        deletedAt: trashedProjectTasks.tasks.find(
          ({ id }) => id === 'trash-root',
        )!.deletedAt,
      },
    }),
  ).toMatchObject({ status: 200 });
  expect(
    await client.call({
      operation: 'taskGet',
      params: { id: 'trash-root' },
    }),
  ).toMatchObject({
    data: {
      task: { projectId: null, undatedList: 'anytime', date: null, time: null },
    },
  });
  expect(
    await client.call({
      operation: 'taskGet',
      params: { id: 'trash-child' },
    }),
  ).toMatchObject({
    data: { task: { projectId: null, parentId: 'trash-root' } },
  });
  expect(await remove('trash-root')).toMatchObject({ status: 200 });
  expect(
    (
      await fetch(origin + '/api/tasks/trash/items', {
        method: 'DELETE',
        headers: otherHeaders,
      })
    ).status,
  ).toBe(200);
  expect(await trash()).toMatchObject({
    data: {
      tasks: expect.arrayContaining([
        expect.objectContaining({ id: 'trash-root' }),
      ]),
    },
  });
  expect(
    await client.call({ operation: 'taskTrashEmpty', params: {} }),
  ).toMatchObject({ status: 200 });
  expect(await trash()).toMatchObject({
    data: { tasks: [], hasAttachments: {} },
  });
  expect((await file()).status).toBe(404);
  expect(
    await client.call({ operation: 'taskGet', params: { id: 'trash-keep' } }),
  ).toMatchObject({ status: 200 });
  expect(await put('purge-root', null)).toMatchObject({ status: 201 });
  expect(await put('purge-child', 'purge-root')).toMatchObject({ status: 201 });
  const rootTarget = { source: 'workspace', ids: ['purge-root'] };
  expect(
    (
      await fetch(origin + '/api/tasks/purge', {
        method: 'POST',
        headers: { ...otherHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify(rootTarget),
      })
    ).status,
  ).toBe(200);
  expect(
    await client.call({ operation: 'taskGet', params: { id: 'purge-child' } }),
  ).toMatchObject({ status: 200 });
  const purgeUpload = await fetch(
    origin + '/api/tasks/purge-child/attachments?filename=purge.txt',
    {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'text/plain' },
      body: 'file on a subtask',
    },
  );
  expect(purgeUpload.status).toBe(201);
  const purgeFile = (await purgeUpload.json()) as {
    attachment: { id: string };
  };
  expect(
    await client.call({ operation: 'taskPurge', params: {}, body: rootTarget }),
  ).toMatchObject({ status: 200 });
  expect(await trash()).toMatchObject({ data: { tasks: [] } });
  expect(
    await client.call({ operation: 'taskGet', params: { id: 'purge-child' } }),
  ).toMatchObject({ status: 404 });
  expect(
    (
      await fetch(
        origin + '/api/attachments/' + purgeFile.attachment.id + '/download',
        { headers },
      )
    ).status,
  ).toBe(404);
  socket.close();
}, 20_000);
