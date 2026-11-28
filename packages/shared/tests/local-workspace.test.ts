import { afterEach, expect, test, vi } from 'vitest';
import { ApiError, type ApiClient, type WorkspaceSync } from '../src/api/index';
import { LocalWorkspace, type LocalStorage } from '../src/api/local-workspace';
import { createSyncSchedule } from '../src/api/sync-schedule';
import type { Project, Task, TaskResource } from '../src/domain/index';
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
  end_time: null,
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
  const rows = new Map<string, TaskResource>();
  const api = {
    // `sync` replays the fake server's rows: a first call is the full
    // snapshot, later calls are deltas that re-list every stored row.
    sync: vi.fn(
      async (since: number | null): Promise<WorkspaceSync> => ({
        cursor: 1,
        full: since === null,
        projects: [],
        tasks: [...rows.values()],
        deletedTaskIds: [],
        deletedProjectIds: [],
        hasAttachments: {},
      }),
    ),
    request: vi.fn().mockResolvedValue({}),
    week: vi.fn().mockResolvedValue({
      weeklyNote: {
        weekStart: '2026-10-12',
        plan: 'Remote',
        review: '',
        updatedAt: null,
      },
    }),
  } satisfies Pick<ApiClient, 'sync' | 'request' | 'week'>;
  let nextId = 0;
  const create = (user = owner) =>
    new LocalWorkspace(user, storage, api, () => String(++nextId));
  return {
    storage,
    api,
    create,
    read: () => JSON.parse(raw!),
    raw: () => raw,
    rows,
  };
}
afterEach(() => vi.useRealTimers());

test('offline task trees, projects, and notes survive a restart before any request', async () => {
  const { api, create, read } = setup();
  const local = create();
  await local.sync();
  api.sync.mockClear();
  await local.commit(() => ({ projects: [project], tasks: [task] }));
  await local.saveWeek('2026-10-12', { plan: 'My plan' });
  expect(api.request).not.toHaveBeenCalled();
  expect(local.state.tasks[0].subtasks[0].title).toBe('Child');
  expect(local.state.pending).toBe(2);
  expect(JSON.stringify(read())).not.toContain('token');
  local.dispose();
  const restored = create();
  await restored.restore();
  expect(restored.state.ready).toBe(true);
  expect(restored.state.tasks[0].subtasks[0].title).toBe('Child');
  expect(restored.state.weeks['2026-10-12'].plan).toBe('My plan');
  expect(restored.state.pending).toBe(2);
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
  let finish!: (value: WorkspaceSync) => void;
  api.sync.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const syncing = local.sync();
  await vi.waitFor(() => expect(finish).toBeTypeOf('function'));
  await local.commit(() => ({ projects: [project], tasks: [] }));
  finish({
    cursor: 1,
    full: true,
    projects: [],
    tasks: [],
    deletedTaskIds: [],
    deletedProjectIds: [],
    hasAttachments: {},
  });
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

test('corrupt or different-account snapshots are kept and never replayed', async () => {
  const { create, raw } = setup();
  const local = create();
  await local.sync();
  const before = raw();
  await expect(
    create({ id: 'another', email: 'another@example.test' }).restore(),
  ).rejects.toThrow('saved workspace');
  expect(raw()).toBe(before);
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

test('weekly note refresh preserves an unsynced field and merges the other remote field', async () => {
  const { create, api } = setup();
  const local = create();
  await local.sync();
  await local.saveWeek('2026-10-12', { plan: 'Local plan' });
  api.week.mockResolvedValueOnce({
    weeklyNote: {
      weekStart: '2026-10-12',
      plan: 'Remote plan',
      review: 'Remote review',
      updatedAt: null,
    },
  });
  await local.refreshWeek('2026-10-12');
  expect(local.state.weeks['2026-10-12']).toMatchObject({
    plan: 'Local plan',
    review: 'Remote review',
  });
});

test('sync schedule pauses in the background/offline and coalesces focus events', async () => {
  vi.useFakeTimers();
  const sync = vi.fn().mockResolvedValue(undefined);
  const schedule = createSyncSchedule(sync);
  schedule.setState(true, true);
  await vi.advanceTimersByTimeAsync(1);
  expect(sync).toHaveBeenCalledTimes(1);
  schedule.setState(true, true);
  schedule.setState(true, true);
  await vi.advanceTimersByTimeAsync(60_000);
  expect(sync).toHaveBeenCalledTimes(2);
  schedule.setState(false, true);
  await vi.advanceTimersByTimeAsync(600_000);
  expect(sync).toHaveBeenCalledTimes(2);
  schedule.setState(true, false);
  schedule.request();
  await vi.advanceTimersByTimeAsync(60_000);
  expect(sync).toHaveBeenCalledTimes(2);
  schedule.setState(true, true);
  await vi.advanceTimersByTimeAsync(1);
  expect(sync).toHaveBeenCalledTimes(3);
  schedule.stop();
  await vi.advanceTimersByTimeAsync(600_000);
  expect(sync).toHaveBeenCalledTimes(3);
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
  api.sync.mockResolvedValueOnce({
    cursor: 7,
    full: true,
    projects: [project],
    tasks: [
      {
        id: 'task',
        title: 'Server task',
        notes: '',
        projectId: null,
        parentId: null,
        date: null,
        time: null,
        end_time: null,
        completedAt: null,
        position: 0,
        createdAt: '2026-10-12T00:00:00.000Z',
        updatedAt: '2026-10-12T00:00:00.000Z',
      },
    ],
    deletedTaskIds: [],
    deletedProjectIds: [],
    hasAttachments: {},
  });
  const local = create();
  await local.sync();
  expect(api.sync).toHaveBeenLastCalledWith(null, expect.anything());
  local.dispose();
  const restored = create();
  await restored.restore();
  expect(restored.state.tasks[0].title).toBe('Server task');
  expect(restored.state.projects[0].id).toBe(project.id);
  expect(restored.state.ready).toBe(true);
});

test('after the first full sync, later syncs apply only the server delta', async () => {
  const { create, api, read } = setup();
  const local = create();
  await local.sync();
  expect(read().version).toBe(3);
  expect(read().cursor).toBe(1);
  api.sync.mockClear();
  // Another device adds a task and completes it while this one is offline.
  api.sync.mockResolvedValueOnce({
    cursor: 9,
    full: false,
    projects: [],
    tasks: [
      {
        id: 'remote',
        title: 'From another device',
        notes: '',
        projectId: null,
        parentId: null,
        date: null,
        time: null,
        end_time: null,
        completedAt: '2026-10-12T01:00:00.000Z',
        position: 5,
        createdAt: '2026-10-12T01:00:00.000Z',
        updatedAt: '2026-10-12T01:00:00.000Z',
      },
    ],
    deletedTaskIds: [],
    deletedProjectIds: [],
    hasAttachments: { remote: true },
  });
  await local.sync();
  expect(api.sync).toHaveBeenLastCalledWith(1, expect.anything());
  expect(read().cursor).toBe(9);
  expect(local.state.tasks.map((row) => row.id)).toEqual(['remote']);
  expect(local.state.tasks[0].done).toBe(true);
  expect(local.state.hasAttachments.remote).toBe(true);
  // Applying the same delta again is a no-op that keeps row identity.
  const before = local.state.tasks[0];
  api.sync.mockResolvedValueOnce({
    cursor: 9,
    full: false,
    projects: [],
    tasks: [
      {
        id: 'remote',
        title: 'From another device',
        notes: '',
        projectId: null,
        parentId: null,
        date: null,
        time: null,
        end_time: null,
        completedAt: '2026-10-12T01:00:00.000Z',
        position: 5,
        createdAt: '2026-10-12T01:00:00.000Z',
        updatedAt: '2026-10-12T01:00:00.000Z',
      },
    ],
    deletedTaskIds: [],
    deletedProjectIds: [],
    hasAttachments: { remote: true },
  });
  await local.sync();
  expect(local.state.tasks[0]).toBe(before);
});

test('a delta tombstone removes the row and its attachment flag', async () => {
  const { create, api, rows, read } = setup();
  const local = create();
  await local.sync();
  rows.set('remote', {
    id: 'remote',
    title: 'From another device',
    notes: '',
    projectId: null,
    parentId: null,
    date: null,
    time: null,
    end_time: null,
    completedAt: null,
    position: 0,
    createdAt: '2026-10-12T01:00:00.000Z',
    updatedAt: '2026-10-12T01:00:00.000Z',
  });
  await local.sync();
  expect(local.state.tasks.map((row) => row.id)).toEqual(['remote']);
  expect(local.state.hasAttachments.remote).toBeUndefined();
  rows.clear();
  api.sync.mockResolvedValueOnce({
    cursor: 12,
    full: false,
    projects: [],
    tasks: [],
    deletedTaskIds: ['remote'],
    deletedProjectIds: [],
    hasAttachments: { remote: false },
  });
  await local.sync();
  expect(local.state.tasks).toEqual([]);
  expect(local.state.hasAttachments).toEqual({});
  expect(read().cursor).toBe(12);
});

test('a short network interruption flushes immediately on reconnect instead of waiting for the poll interval', async () => {
  vi.useFakeTimers();
  const sync = vi.fn().mockResolvedValue(undefined);
  const schedule = createSyncSchedule(sync);
  schedule.setState(true, true);
  await vi.advanceTimersByTimeAsync(1);
  schedule.setState(true, false);
  await vi.advanceTimersByTimeAsync(1000);
  schedule.setState(true, true);
  await vi.advanceTimersByTimeAsync(1);
  expect(sync).toHaveBeenCalledTimes(2);
  schedule.stop();
});

test('staged task deletion survives reload and Undo preserves tree IDs and rank', async () => {
  const { api, create, rows } = setup();
  const { subtasks, done: _done, ...root } = task;
  const createdAt = new Date(task.createdAt).toISOString();
  rows.set(root.id, {
    ...root,
    createdAt,
    updatedAt: createdAt,
    completedAt: null,
  });
  rows.set('child', {
    ...rows.get(root.id)!,
    id: 'child',
    parentId: root.id,
    title: subtasks[0].title,
  });
  const local = create();
  await local.sync();
  const deletion = await local.stageTaskDelete(root.id);
  expect(local.state.tasks).toEqual([]);
  local.dispose();

  const restored = create();
  await restored.restore();
  expect(restored.state.stagedDeletes).toMatchObject([deletion!]);
  await restored.sync();
  expect(api.request).not.toHaveBeenCalled();
  expect(await restored.undoTaskDelete(deletion!.id)).toBe(true);
  expect(restored.state.tasks).toMatchObject([
    { id: root.id, position: root.position, subtasks: [{ id: 'child' }] },
  ]);
});

test('a note conflict keeps dependent drafts and lets an unrelated write sync', async () => {
  const { api, storage } = setup();
  const stamp = '2026-11-28T12:00:00.000Z';
  const original = {
    id: 'note',
    title: 'Original',
    body: '',
    revision: 1,
    createdAt: stamp,
    updatedAt: stamp,
  };
  const remote = { ...original, title: 'Remote edit', revision: 2 };
  let next = 0;
  const local = new LocalWorkspace(
    owner,
    storage,
    api,
    () => String(++next),
    () => true,
    true,
  );
  const snapshot: WorkspaceSync = {
    full: true,
    cursor: 0,
    tasks: [],
    deletedTaskIds: [],
    projects: [],
    deletedProjectIds: [],
    hasAttachments: {},
    notes: [original],
    deletedNoteIds: [],
  };
  api.sync.mockResolvedValueOnce(snapshot).mockResolvedValue({
    ...snapshot,
    full: false,
    cursor: 1,
    notes: [remote],
  });
  await local.sync();
  const first = await local.saveNote({ title: 'Mine', body: '' }, original);
  await local.saveNote({ title: 'Mine', body: 'My second edit' }, first);
  await local.saveWeek('2026-11-23', { plan: 'Unrelated' });
  api.request.mockRejectedValueOnce(
    new ApiError(409, 'Note changed', { current: remote }),
  );
  await local.sync();
  expect(api.request.mock.calls.map(([path]) => path)).toEqual([
    '/notes/note',
    '/weeks/2026-11-23',
  ]);
  expect(local.state.notes).toEqual([remote]);
  expect(local.state.pending).toBe(0);
  expect(local.state.failures.map((failure) => failure.write)).toMatchObject([
    { kind: 'note', draft: { title: 'Mine', body: '' } },
    { kind: 'note', draft: { title: 'Mine', body: 'My second edit' } },
  ]);
  expect(local.state.weeks['2026-11-23'].plan).toBe('Unrelated');
});
