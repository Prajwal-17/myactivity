import { afterEach, expect, test, vi } from 'vitest';
import { createApiClient } from '../src/api';
import { connectWorkspace } from '../src/api/realtime-workspace';
import { WorkspaceChannel } from '../src/api/workspace-channel';

afterEach(() => vi.useRealTimers());

class TestSocket {
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  send = vi.fn<(message: string) => void>();
  close = vi.fn();

  receive(message: object) {
    this.onmessage?.({ data: JSON.stringify(message) });
  }
}

function harness() {
  const sockets: TestSocket[] = [];
  const open = vi.fn(() => {
    const socket = new TestSocket();
    sockets.push(socket);
    return socket as unknown as WebSocket;
  });
  const channel = new WorkspaceChannel({
    account: 'owner',
    origin: 'https://app.test',
    open,
  });
  return { channel, sockets, open };
}

test('attachment reads fall back to authenticated HTTP during a connection interruption', async () => {
  const { channel } = harness();
  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockResolvedValue(Response.json({ attachments: [{ id: 'file' }] }));
  const api = createApiClient({
    baseURL: 'https://app.test/api',
    channel,
    fetch,
    headers: () => ({ 'X-MyActivity-Account': 'owner' }),
  });
  expect(await api.attachments('task')).toEqual({
    attachments: [{ id: 'file' }],
  });
  expect(fetch).toHaveBeenCalledOnce();
  expect(
    new Headers(fetch.mock.calls[0][1]?.headers).get('X-MyActivity-Account'),
  ).toBe('owner');
  const controller = new AbortController();
  controller.abort();
  await expect(api.attachments('task', controller.signal)).rejects.toThrow();
  expect(fetch).toHaveBeenCalledOnce();
});

test('workspace requests use a correlated WebSocket call and HTTP remains available for sessions', async () => {
  const { channel, sockets, open } = harness();
  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockResolvedValue(Response.json({ user: { id: 'owner' } }));
  const api = createApiClient({
    baseURL: 'https://app.test/api',
    channel,
    fetch,
  });
  channel.setEnabled(true);
  expect(open).toHaveBeenCalledWith(
    'wss://app.test/api/workspace/socket?account=owner',
  );
  const socket = sockets[0];
  const pending = api.request('/tasks/example', {
    method: 'PATCH',
    body: '{ "title": "Saved" }',
  });
  socket.receive({ type: 'ready' });
  await vi.waitFor(() => expect(socket.send).toHaveBeenCalledOnce());
  const call: unknown = JSON.parse(socket.send.mock.calls[0][0]);
  expect(call).toMatchObject({
    type: 'call',
    requestId: '1',
    operation: 'taskUpdate',
    params: { id: 'example' },
    body: { title: 'Saved' },
  });
  socket.receive({
    type: 'result',
    requestId: '1',
    status: 200,
    data: { task: { title: 'Saved' } },
  });
  expect(await pending).toEqual({ task: { title: 'Saved' } });
  expect(fetch).not.toHaveBeenCalled();
  expect(await api.session()).toEqual({ user: { id: 'owner' } });
  expect(fetch).toHaveBeenCalledOnce();
  channel.setEnabled(false);
});

test('the workspace wakes on pushes and reconnects, with no polling while idle, hidden or offline', async () => {
  vi.useFakeTimers();
  const { channel, sockets, open } = harness();
  const local = {
    sync: vi.fn().mockResolvedValue(undefined),
    error: null,
    onChange: null,
  };
  const controller = connectWorkspace(
    local,
    channel,
    vi.fn().mockResolvedValue(undefined),
  );
  controller.setState(true, true);
  sockets[0].receive({ type: 'ready' });
  await vi.advanceTimersByTimeAsync(1);
  expect(local.sync).toHaveBeenCalledTimes(1);
  for (let i = 0; i < 4; i++) {
    await vi.advanceTimersByTimeAsync(25_000);
    sockets[0].onmessage?.({ data: 'pong' });
  }
  expect(local.sync).toHaveBeenCalledTimes(1);
  sockets[0].receive({ type: 'changed' });
  await vi.advanceTimersByTimeAsync(1);
  expect(local.sync).toHaveBeenCalledTimes(2);

  const pending = channel.call(
    { operation: 'taskList', params: {} },
    new AbortController().signal,
  );
  const rejected = expect(pending).rejects.toThrow(
    'connection was interrupted',
  );
  controller.setState(false, true);
  await rejected;
  controller.setState(true, false);
  await vi.advanceTimersByTimeAsync(60_000);
  expect(open).toHaveBeenCalledTimes(1);
  expect(local.sync).toHaveBeenCalledTimes(2);
  expect(sockets[0].close).toHaveBeenCalledOnce();

  controller.setState(true, true);
  sockets[1].receive({ type: 'ready' });
  await vi.advanceTimersByTimeAsync(1);
  expect(local.sync).toHaveBeenCalledTimes(3);
  sockets[1].onclose?.();
  await vi.advanceTimersByTimeAsync(500);
  sockets[2].receive({ type: 'ready' });
  await vi.advanceTimersByTimeAsync(1);
  expect(local.sync).toHaveBeenCalledTimes(5);
  controller.stop();
  await vi.advanceTimersByTimeAsync(60_000);
  expect(open).toHaveBeenCalledTimes(3);
});
