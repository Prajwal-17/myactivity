import { afterEach, expect, test, vi } from 'vitest';
import { ApiError, type ApiClient } from '../src/api/index';
import { LocalWorkspace, type LocalStorage } from '../src/api/local-workspace';
import type { Project, Task } from '../src/domain/index';
import { moveToUndatedList } from '../src/domain/task-lists';
const owner = { id: 'owner', email: 'owner@example.test' };
const project: Project = {
  id: 'project',
  name: 'Project',
  color: 'blue',
  archived: false,
  position: 0,
};
const task: Task = {
  id: 'parent',
  title: 'Parent',
  notes: '',
  parentId: null,
  projectId: 'project',
  date: null,
  time: null,
  done: false,
  completedAt: null,
  createdAt: 1,
  position: 0,
  subtasks: [{ id: 'child', title: 'Child', done: false }],
};
function setup() {
  let raw: string | null = null;
  let serial: Promise<unknown> = Promise.resolve();
  const storage: LocalStorage = {
    get: async () => raw,
    set: async (value) => {
      raw = value;
    },
    lock: (run) => {
      const result = serial.then(run, run);
      serial = result.catch(() => {});
      return result;
    },
  };
  const api = {
    resources: vi
      .fn()
      .mockResolvedValue({ projects: [], tasks: [], hasAttachments: {} }),
    request: vi.fn().mockResolvedValue({}),
  } satisfies Pick<ApiClient, 'resources' | 'request'>;
  let nextId = 0;
  const create = (user = owner) =>
    new LocalWorkspace(user, storage, api, () => String(++nextId));
  return { storage, api, create, read: () => JSON.parse(raw!), raw: () => raw };
}
afterEach(() => vi.useRealTimers());

test('offline task trees and projects survive a restart before any request', async () => {
  const { api, create, read } = setup();
  const local = create();
  await local.sync();
  api.resources.mockClear();
  await local.commit(() => ({ projects: [project], tasks: [task] }));
  expect(api.request).not.toHaveBeenCalled();
  expect(local.state.tasks[0].subtasks[0].title).toBe('Child');
  expect(local.state.pending).toBe(1);
  expect(JSON.stringify(read())).not.toContain('token');
  local.dispose();
  const restored = create();
  await restored.restore();
  expect(restored.state.ready).toBe(true);
  expect(restored.state.tasks[0].subtasks[0].title).toBe('Child');
  expect(restored.state.pending).toBe(1);
});

test('partial success is checkpointed and only unfinished writes retry after restart', async () => {
  const { api, create, read } = setup();
  const local = create();
  await local.sync();
  await local.commit(() => ({ projects: [project], tasks: [task] }));
  api.request.mockImplementation(async (path) => {
    if (path === '/projects') return {};
    throw new TypeError('offline');
  });
  await local.sync();
  expect(local.state.pending).toBe(1);
  expect(read().confirmed.projects).toHaveLength(1);
  expect(read().queue[0].change.projects).toEqual([]);
  expect(local.state.tasks[0].subtasks).toHaveLength(1);
  local.dispose();
  const restored = create();
  await restored.restore();
  api.request.mockReset().mockResolvedValue({});
  await restored.sync();
  const paths = api.request.mock.calls.map(([path]) => path);
  expect(paths).toEqual(['/tasks', '/tasks']);
  expect(restored.state.pending).toBe(0);
});

test('an offline move between undated lists survives restart and syncs as a patch', async () => {
  const { api, create } = setup();
  const original = { ...task, projectId: null, subtasks: [] };
  api.resources.mockResolvedValue({
    projects: [],
    hasAttachments: {},
    tasks: [
      {
        id: original.id,
        title: original.title,
        notes: original.notes,
        projectId: original.projectId,
        parentId: original.parentId,
        date: original.date,
        time: original.time,
        completedAt: null,
        position: original.position,
        createdAt: new Date(1).toISOString(),
        updatedAt: new Date(1).toISOString(),
      },
    ],
  });
  const local = create();
  await local.sync();

  await local.commit(() => ({
    projects: [],
    tasks: [{ ...original, ...moveToUndatedList('someday', null) }],
  }));
  local.dispose();
  const restored = create();
  await restored.restore();
  expect(restored.state.tasks[0].undatedList).toBe('someday');
  expect(restored.state.pending).toBe(1);
  await restored.sync();
  expect(api.request).toHaveBeenCalledWith(
    '/tasks/parent',
    expect.objectContaining({
      method: 'PATCH',
      body: JSON.stringify({ undatedList: 'someday' }),
    }),
  );
});

test('authentication expiry preserves queued edits and unauthorized writes cannot become success', async () => {
  const { api, create } = setup();
  const local = create();
  await local.sync();
  await local.commit(() => ({ projects: [project], tasks: [] }));
  api.request.mockRejectedValue(new ApiError(401, 'Please sign in'));
  await local.sync();
  expect(local.state.pending).toBe(1);
  expect(local.state.failures).toHaveLength(0);
  expect(local.state.projects[0].id).toBe(project.id);
});

test('permanent rejection rolls back only that edit and retains a durable retry', async () => {
  const { api, create } = setup();
  const local = create();
  await local.sync();
  await local.commit(() => ({ projects: [project], tasks: [] }));
  api.request.mockRejectedValue(new ApiError(403, 'Rejected'));
  await local.sync();
  expect(local.state.pending).toBe(0);
  expect(local.state.projects).toEqual([]);
  expect(local.state.failures).toHaveLength(1);
  local.dispose();
  const restored = create();
  await restored.restore();
  await restored.retry(restored.state.failures[0]);
  expect(restored.state.projects[0].id).toBe(project.id);
  expect(restored.state.failures).toHaveLength(0);
});

test('a server refresh cannot replace edits made while its read was in flight', async () => {
  const { api, create } = setup();
  const local = create();
  await local.sync();
  let finish!: (value: { tasks: []; projects: []; hasAttachments: {} }) => void;
  api.resources.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const syncing = local.sync();
  await vi.waitFor(() => expect(finish).toBeTypeOf('function'));
  await local.commit(() => ({ projects: [project], tasks: [] }));
  finish({ tasks: [], projects: [], hasAttachments: {} });
  await syncing;
  expect(local.state.projects[0].id).toBe(project.id);
  expect(local.state.pending).toBe(1);
});

test('two local writers preserve each other’s queued changes', async () => {
  const { create } = setup();
  const first = create();
  const second = create();
  await first.sync();
  await second.restore();
  await Promise.all([
    first.commit((value) => ({
      ...value,
      projects: [...value.projects, project],
    })),
    second.commit((value) => ({
      ...value,
      projects: [...value.projects, { ...project, id: 'second' }],
    })),
  ]);
  await first.restore();
  expect(first.state.projects.map((row) => row.id)).toEqual([
    'project',
    'second',
  ]);
  expect(first.state.pending).toBe(2);
});

test('storage failures do not claim a successful local save or send the edit', async () => {
  const { api, create, storage } = setup();
  const local = create();
  await local.sync();
  storage.set = async () => {
    throw new Error('Disk full');
  };
  await expect(
    local.commit(() => ({ projects: [project], tasks: [] })),
  ).rejects.toThrow('Disk full');
  expect(local.state.projects).toEqual([]);
  expect(local.state.pending).toBe(0);
  expect(api.request).not.toHaveBeenCalled();
});

test('outbox corruption and different-account snapshots are kept and never replayed', async () => {
  const { create, raw, storage, read, api } = setup();
  const local = create();
  await local.sync();
  const before = raw();
  await expect(
    create({ id: 'another', email: 'another@example.test' }).restore(),
  ).rejects.toThrow('saved workspace');
  expect(raw()).toBe(before);
  await storage.set(
    JSON.stringify({ ...read(), queue: [{ kind: 'unknown' }] }),
  );
  const damaged = raw();
  await expect(create().restore()).rejects.toThrow('saved workspace');
  await create().sync();
  expect(raw()).toBe(damaged);
  expect(api.request).not.toHaveBeenCalled();
});

test('an unreadable remote cache refreshes without dropping pending edits or retries', async () => {
  const { create, api, storage, raw, read } = setup();
  const local = create();
  await local.sync();
  await local.commit(() => ({ projects: [project], tasks: [] }));
  api.request.mockRejectedValueOnce(new ApiError(403, 'Rejected'));
  await local.sync();
  const failure = local.state.failures[0];
  await local.commit(() => ({ projects: [project], tasks: [] }));
  const snapshot = read();
  await storage.set(
    JSON.stringify({
      ...snapshot,
      confirmed: { tasks: [null] },
      queue: [{ kind: 'writing' }, ...snapshot.queue],
      failures: [{ write: { kind: 'week' } }, ...snapshot.failures],
    }),
  );
  const damaged = raw();

  const restored = create();
  await restored.restore();
  expect(raw()).toBe(damaged);
  expect(restored.state.ready).toBe(false);
  expect(restored.state.pending).toBe(1);
  expect(restored.state.failures).toEqual([failure]);

  api.resources.mockResolvedValueOnce({
    projects: [{ ...project, id: 'remote' }],
    tasks: [],
    hasAttachments: {},
  });
  await restored.sync();
  expect(restored.state.ready).toBe(true);
  expect(restored.state.projects[0].id).toBe('remote');
  expect(restored.state.pending).toBe(0);
  expect(restored.state.failures).toEqual([failure]);
  await expect(create().restore()).resolves.toBeUndefined();
});

test('idempotent delete retry accepts an already removed server row', async () => {
  const { create, api, storage, read } = setup();
  const local = create();
  await local.sync();
  const data = read();
  data.confirmed.projects = [project];
  await storage.set(JSON.stringify(data));
  await local.restore();
  await local.commit(() => ({ projects: [], tasks: [] }));
  api.request.mockRejectedValue(new ApiError(404, 'Missing'));
  await local.sync();
  expect(local.state.pending).toBe(0);
  expect(local.state.failures).toEqual([]);
});

test('a partially saved parent retries its last child once while keeping the complete local tree', async () => {
  const { create, api, read } = setup();
  const local = create();
  await local.sync();
  const parent = {
    ...task,
    projectId: null,
    subtasks: [
      { id: 'first', title: 'First', done: false },
      { id: 'last', title: 'Last', done: false },
    ],
  };
  await local.commit(() => ({ tasks: [parent], projects: [] }));
  const created: string[] = [];
  let offline = true;
  api.request.mockImplementation(async (_path, options) => {
    if (options.method === 'GET') throw new ApiError(404, 'Missing');
    const body = JSON.parse(options.body);
    if (body.id === 'last' && offline) throw new ApiError(503, 'Offline');
    created.push(body.id);
  });
  await local.sync();
  expect(local.state.tasks[0].subtasks.map((row) => row.id)).toEqual([
    'first',
    'last',
  ]);
  expect(
    read().queue[0].change.tasks.map((row: { id: string }) => row.id),
  ).toEqual(['last']);
  offline = false;
  await local.sync();
  expect(created).toEqual(['parent', 'first', 'last']);
});

test('server-only metadata is stripped when a saved snapshot is restored', async () => {
  const { create, api } = setup();
  api.resources.mockResolvedValueOnce({
    projects: [
      {
        ...project,
        createdAt: '2026-10-12T00:00:00Z',
        updatedAt: '2026-10-12T00:00:00Z',
      },
    ],
    tasks: [
      {
        id: 'task',
        title: 'Server task',
        notes: '',
        projectId: null,
        parentId: null,
        date: null,
        time: null,
        completedAt: null,
        position: 0,
        createdAt: '2026-10-12T00:00:00Z',
        updatedAt: '2026-10-12T00:00:00Z',
      },
    ],
    hasAttachments: {},
  });
  const local = create();
  await local.sync();
  local.dispose();
  const restored = create();
  await restored.restore();
  expect(restored.state.tasks[0].title).toBe('Server task');
  expect(restored.state.projects[0].id).toBe(project.id);
  expect(restored.state.ready).toBe(true);
});
