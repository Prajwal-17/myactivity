import { spawnSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { unstable_dev, type Unstable_DevWorker } from 'wrangler';
import WebSocket from 'ws';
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
      'DB',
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
