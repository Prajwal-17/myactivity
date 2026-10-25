import { expect, test, vi } from 'vitest';
import { ApiError } from '../src/api';
import { LocalWorkspace } from '../src/api/local-workspace';
import {
  groupWriting,
  writingContentSchema,
  writingEntrySchema,
  writingDateSchema,
  writingTimeSchema,
  writingDate,
  type WritingEntry,
} from '../src/domain';

const owner = { id: 'writer', email: 'writer@example.test' };
function setup() {
  let raw: string | null = null;
  let nextId = 0;
  const remote = new Map<string, WritingEntry>();
  const storage = {
    get: async () => raw,
    set: async (value: string) => {
      raw = value;
    },
  };
  const request = vi.fn(async (path: string, options?: RequestInit) => {
    if (path === '/writing' && !options?.method)
      return { writing: [...remote.values()] };
    const body = options?.body ? JSON.parse(String(options.body)) : null;
    if (options?.method === 'POST') {
      const entry = remote.get(body.id) ?? {
        ...body,
        updatedAt: body.createdAt,
      };
      remote.set(body.id, entry);
      return { writing: entry };
    }
    const id = path.split('/').at(-1)!;
    if (!remote.has(id)) throw new ApiError(404, 'Thought not found.');
    if (options?.method === 'DELETE') {
      remote.delete(id);
      return {};
    }
    const entry = {
      ...remote.get(id)!,
      ...(body.content !== undefined ? { content: body.content } : {}),
      ...(body.date ? { date: body.date } : {}),
      ...(body.time ? { time: body.time } : {}),
      updatedAt: new Date().toISOString(),
    };
    remote.set(id, entry);
    return { writing: entry };
  });
  const api = {
    request,
    resources: async () => ({ tasks: [], projects: [], hasAttachments: {} }),
    week: vi.fn(),
  };
  const create = (user = owner) =>
    new LocalWorkspace(
      user,
      storage,
      api as never,
      () => `writing-${++nextId}`,
    );
  return { create, request, remote, storage, read: () => JSON.parse(raw!) };
}

test('thoughts and subsequent edits survive offline restart and sync in order', async () => {
  const { create, request, remote } = setup();
  const local = create();
  const first = await local.saveWriting('  A first thought  ');
  await local.saveWriting('Revised while offline', first.id);
  const removed = await local.saveWriting('Delete me');
  await local.deleteWriting(removed.id);
  expect(request).not.toHaveBeenCalled();
  expect(local.state.writing.map((entry) => entry.content)).toEqual([
    'Revised while offline',
  ]);
  local.dispose();
  const restored = create();
  await restored.restore();
  expect(restored.state.pending).toBe(4);
  expect(restored.state.writing[0].createdAt).toBe(first.createdAt);
  await restored.sync();
  expect(restored.state.pending).toBe(0);
  expect([...remote.values()].map((entry) => entry.content)).toEqual([
    'Revised while offline',
  ]);
  expect(request.mock.calls.map(([, options]) => options?.method)).toEqual([
    'POST',
    'PATCH',
    'POST',
    'DELETE',
  ]);
});

test('lost creation and deletion acknowledgements retry without duplicates', async () => {
  const { create, request, remote } = setup();
  const local = create();
  const entry = await local.saveWriting('Keep this exactly once');
  const send = request.getMockImplementation()!;
  request.mockImplementationOnce(async (...args) => {
    await send(...args);
    throw new TypeError('Connection dropped');
  });
  await local.sync();
  expect(remote.size).toBe(1);
  expect(local.state.pending).toBe(1);
  await local.sync();
  expect(remote.size).toBe(1);
  expect(local.state.pending).toBe(0);
  await local.deleteWriting(entry.id);
  request.mockImplementationOnce(async (...args) => {
    await send(...args);
    throw new TypeError('Connection dropped');
  });
  await local.sync();
  expect(local.state.pending).toBe(1);
  await local.sync();
  expect(local.state.pending).toBe(0);
  expect(local.state.writing).toEqual([]);
});

test('a rejected edit rolls back and retains its draft for retry after restart', async () => {
  const { create, request } = setup();
  const local = create();
  const entry = await local.saveWriting('Original');
  await local.sync();
  await local.saveWriting('My retained draft', entry.id);
  request.mockRejectedValueOnce(new ApiError(403, 'Save rejected'));
  await local.sync();
  expect(local.state.writing[0].content).toBe('Original');
  expect(local.state.failures[0].write).toMatchObject({
    kind: 'writing',
    after: { content: 'My retained draft' },
  });
  local.dispose();
  const restored = create();
  await restored.restore();
  await restored.retry(restored.state.failures[0]);
  await restored.sync();
  expect(restored.state.failures).toEqual([]);
  expect(restored.state.writing[0].content).toBe('My retained draft');
});

test('writing restores older snapshots and never restores another account’s private data', async () => {
  const { create, storage, read } = setup();
  const local = create();
  await local.sync();
  const old = read();
  delete old.writing;
  delete old.writingReady;
  await storage.set(JSON.stringify(old));
  await local.restore();
  expect(local.state.writing).toEqual([]);
  await local.saveWriting('Private thought');
  const other = create({
    id: 'another-account',
    email: 'another@example.test',
  });
  await expect(other.restore()).rejects.toThrow('could not be read');
  expect(other.state.writing).toEqual([]);
  expect(read().queue[0].after.content).toBe('Private thought');
});

test('writing groups newest first by the app timezone, including month boundaries', () => {
  const entry = (id: string, createdAt: string): WritingEntry =>
    writingEntrySchema.parse({
      id,
      createdAt,
      updatedAt: createdAt,
      content: id,
    });
  const groups = groupWriting([
    entry('earlier', '2026-09-30T17:00:00.000Z'),
    entry('month-boundary', '2026-09-30T19:00:00.000Z'),
    entry('latest', '2026-10-10T12:00:00.000Z'),
  ]);
  expect(groups.map((group) => group.label)).toEqual([
    'October 2026',
    'September 2026',
  ]);
  expect(groups[0].entries.map((entry) => entry.id)).toEqual([
    'latest',
    'month-boundary',
  ]);
  expect(writingContentSchema.safeParse('  \n ').success).toBe(false);
  expect(writingContentSchema.safeParse('x'.repeat(10001)).success).toBe(false);
});

test('chosen dates survive offline restart, move month groups, and preserve creation times', async () => {
  const { create, request, remote } = setup();
  const local = create();
  const entry = await local.saveWriting(
    'A backdated thought',
    undefined,
    '2026-09-30',
  );
  await local.saveWriting('A newer day', undefined, '2026-10-02');
  expect(groupWriting(local.state.writing).map((group) => group.label)).toEqual(
    ['October 2026', 'September 2026'],
  );
  local.dispose();
  const restored = create();
  await restored.restore();
  expect(
    restored.state.writing.find((item) => item.id === entry.id)?.date,
  ).toBe('2026-09-30');
  await restored.sync();
  remote.set(entry.id, {
    ...remote.get(entry.id)!,
    content: 'Newer text from another device',
  });
  await restored.saveWriting(entry.content, entry.id, '2026-08-31');
  await restored.sync();
  expect(remote.get(entry.id)).toMatchObject({
    date: '2026-08-31',
    createdAt: entry.createdAt,
    content: 'Newer text from another device',
  });
  expect(
    groupWriting(restored.state.writing).map((group) => group.label),
  ).toEqual(['October 2026', 'August 2026']);
  request.mockClear();
  await restored.saveWriting('Content only', entry.id);
  await restored.sync();
  expect(JSON.parse(String(request.mock.calls[0][1]?.body))).toEqual({
    content: 'Content only',
  });
  expect(remote.get(entry.id)?.date).toBe('2026-08-31');
  expect(writingDateSchema.safeParse('2026-02-30').success).toBe(false);
});

test('legacy cached thoughts and queued writes acquire dates without losing drafts', async () => {
  const { create, storage, read } = setup();
  const local = create();
  const entry = await local.saveWriting('Queued before date input existed');
  const snapshot = read();
  delete snapshot.queue[0].after.date;
  delete snapshot.queue[0].after.time;
  await storage.set(JSON.stringify(snapshot));
  const restored = create();
  await restored.restore();
  expect(restored.state.writing[0]).toMatchObject({
    content: entry.content,
    date: entry.date,
    time: entry.time,
  });
  await restored.sync();
  expect(restored.state.pending).toBe(0);
  expect(restored.state.writing[0].date).toBe(entry.date);
});

test('entry times survive restart, sort within a day, and patch without overwriting other fields', async () => {
  const { create, request, remote } = setup();
  const local = create();
  const entry = await local.saveWriting(
    'Morning thought',
    undefined,
    '2026-09-30',
    '00:05',
  );
  await local.saveWriting('Evening thought', undefined, '2026-09-30', '23:59');
  expect(local.state.writing.map((item) => item.time)).toEqual([
    '23:59',
    '00:05',
  ]);
  local.dispose();
  const restored = create();
  await restored.restore();
  expect(
    restored.state.writing.find((item) => item.id === entry.id)?.time,
  ).toBe('00:05');
  await restored.sync();
  remote.set(entry.id, {
    ...remote.get(entry.id)!,
    content: 'Remote text',
    date: '2026-10-01',
  });
  request.mockClear();
  await restored.saveWriting(entry.content, entry.id, entry.date, '17:45');
  await restored.sync();
  expect(JSON.parse(String(request.mock.calls[0][1]?.body))).toEqual({
    time: '17:45',
  });
  expect(remote.get(entry.id)).toMatchObject({
    content: 'Remote text',
    date: '2026-10-01',
    time: '17:45',
    createdAt: entry.createdAt,
  });
  await restored.saveWriting('Content only', entry.id);
  await restored.sync();
  expect(remote.get(entry.id)?.time).toBe('17:45');
  expect(
    writingEntrySchema.parse({
      id: 'legacy',
      content: 'Legacy',
      createdAt: '2026-09-30T19:05:00.000Z',
      updatedAt: '2026-09-30T19:05:00.000Z',
    }),
  ).toMatchObject({ date: '2026-10-01', time: '00:35' });
  expect(writingDate('2026-09-30', '17:45')).toContain('5:45 PM');
  for (const value of ['24:00', '9:00', '12:60', ''])
    expect(writingTimeSchema.safeParse(value).success).toBe(false);
});
