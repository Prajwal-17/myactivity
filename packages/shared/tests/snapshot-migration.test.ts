import { expect, test, vi } from 'vitest';
import { LocalWorkspace, type LocalStorage } from '../src/api/local-workspace';
import { parseLocalSnapshot } from '../src/api/local-snapshot';
import type { ApiClient } from '../src/api/index';
import type { Task } from '../src/domain/index';

const owner = { id: 'owner', email: 'owner@example.test' };
const other = { id: 'other', email: 'other@example.test' };

const parentRow = {
  id: 'parent',
  title: 'Gym',
  done: false,
  notes: '',
  projectId: 'project',
  parentId: null,
  date: '2026-11-26',
  time: '09:30',
  completedAt: null,
  createdAt: 1,
  position: 0,
} as Record<string, unknown>;

/** A v1 snapshot exactly as the pre-`end_time` web build wrote it: version 1,
 *  task rows and queued change rows without the field. Rows stay loosely
 *  typed on purpose — they must not grow `end_time` to compile. */
function v1Snapshot(account: string) {
  return {
    version: 1,
    account,
    ready: true,
    confirmed: {
      tasks: [
        {
          ...parentRow,
          subtasks: [
            {
              id: 'child',
              title: 'Stretch',
              done: false,
              date: null,
              time: null,
              position: 0,
            },
          ],
        },
      ],
      projects: [
        {
          id: 'project',
          name: 'Health',
          color: 'green',
          archived: false,
          position: 0,
        },
      ],
    },
    hasAttachments: { parent: true },
    weeks: {},
    queue: [
      {
        id: 'write-1',
        kind: 'workspace',
        change: {
          tasks: [
            {
              id: 'parent',
              before: parentRow,
              after: { ...parentRow, title: 'Gym session' },
              patch: { title: 'Gym session' },
            },
          ],
          projects: [],
        },
      },
    ],
    failures: [],
  } as Record<string, unknown>;
}

function v1Tasks(snapshot: Record<string, unknown>) {
  const confirmed = snapshot.confirmed as {
    tasks: Array<Record<string, unknown>>;
  };
  return confirmed.tasks;
}

function v1QueueEdits(snapshot: Record<string, unknown>) {
  const queue = snapshot.queue as Array<Record<string, unknown>>;
  const change = queue[0].change as {
    tasks: Array<Record<string, unknown>>;
  };
  return change.tasks;
}

function setup(account = owner) {
  let raw: string | null = null;
  let writes = 0;
  const storage: LocalStorage = {
    get: async () => raw,
    set: async (value) => {
      raw = value;
      writes++;
    },
  };
  // A tiny server: POST/PATCH persist rows, sync() replays them so the
  // confirmed state survives the outbox's quiet refresh.
  const rows = new Map<string, Record<string, unknown>>();
  const sync = vi.fn(async (since: number | null) => ({
    cursor: 1,
    full: since === null,
    projects: [],
    tasks: [...rows.values()],
    deletedTaskIds: [],
    deletedProjectIds: [],
    hasAttachments: {},
  }));
  const request = vi.fn(async (path: string, options?: RequestInit) => {
    if (path === '/tasks' && options?.method === 'POST') {
      const body = JSON.parse(options.body as string) as Record<
        string,
        unknown
      >;
      rows.set(String(body.id), {
        ...body,
        createdAt: '2026-11-26T04:00:00.000Z',
        updatedAt: '2026-11-26T04:00:00.000Z',
      });
      return {};
    }
    if (path.startsWith('/tasks/') && options?.method === 'PATCH') {
      const id = decodeURIComponent(path.slice('/tasks/'.length));
      const row = rows.get(id);
      if (row) Object.assign(row, JSON.parse(options.body as string));
      return {};
    }
    return {};
  });
  const week = vi.fn().mockResolvedValue({
    weeklyNote: {
      weekStart: '2026-11-23',
      plan: '',
      review: '',
      updatedAt: null,
    },
  });
  const api = { sync, request, week } as unknown as Pick<
    ApiClient,
    'sync' | 'request' | 'week'
  >;
  const local = new LocalWorkspace(account, storage, api, () => 'new-id');
  return { local, read: () => raw, writeCount: () => writes, request };
}

test('v1 snapshots migrate in place with their queue and confirmed tasks intact', async () => {
  const { request } = setup();
  const seeded = new LocalWorkspace(
    owner,
    {
      get: async () => JSON.stringify(v1Snapshot(owner.id)),
      set: async () => {},
    },
    { sync: vi.fn(), request, week: vi.fn() } as unknown as Pick<
      ApiClient,
      'sync' | 'request' | 'week'
    >,
    () => 'new-id',
  );
  await seeded.restore();
  expect(seeded.state.tasks[0].title).toBe('Gym session');
  expect(seeded.state.pending).toBe(1);
  expect(seeded.state.tasks[0].end_time).toBeNull();
  seeded.dispose();
});

test('migrated payloads persist as version 3 with explicit null end times', () => {
  const parsed = parseLocalSnapshot(v1Snapshot(owner.id));
  expect(parsed.ok).toBe(true);
  if (!parsed.ok) return;
  expect(parsed.migrated).toBe(true);
  expect(parsed.data.version).toBe(3);
  expect(parsed.data.cursor).toBeNull();
  const tasks = v1Tasks(parsed.data as unknown as Record<string, unknown>);
  expect(tasks[0]).toMatchObject({ end_time: null, title: 'Gym' });
  expect(tasks[0].subtasks).toEqual([
    expect.objectContaining({ end_time: null }),
  ]);
  const edits = v1QueueEdits(parsed.data as unknown as Record<string, unknown>);
  expect(edits[0].after).toMatchObject({ end_time: null });
  expect(edits[0].before).toMatchObject({ end_time: null });
});

test('v2 snapshots migrate and tolerate missing end times', () => {
  const v2: Record<string, unknown> = { ...v1Snapshot(owner.id), version: 2 };
  const explicit = parseLocalSnapshot({
    ...v2,
    confirmed: {
      ...(v2.confirmed as Record<string, unknown>),
      tasks: v1Tasks(v2).map((row) => ({ ...row, end_time: null })),
    },
  });
  expect(explicit.ok).toBe(true);
  if (explicit.ok) {
    expect(explicit.migrated).toBe(true);
    expect(explicit.data.version).toBe(3);
    expect(explicit.data.cursor).toBeNull();
  }
  const withoutField = parseLocalSnapshot({
    ...v2,
    confirmed: {
      ...(v2.confirmed as Record<string, unknown>),
      tasks: v1Tasks(v2).map(({ end_time: _dropped, ...row }) => row),
    },
  });
  expect(withoutField.ok).toBe(true);
  if (withoutField.ok) {
    expect(withoutField.migrated).toBe(true);
    expect(
      v1Tasks(withoutField.data as unknown as Record<string, unknown>)[0],
    ).toMatchObject({ end_time: null });
  }
});

test('snapshots from builds with writing keep the workspace and drop its queued writes', () => {
  const base = v1Snapshot(owner.id);
  const legacy = {
    ...base,
    version: 2,
    confirmed: {
      ...(base.confirmed as Record<string, unknown>),
      tasks: v1Tasks(base).map((row) => ({ ...row, end_time: null })),
    },
    writing: [{ id: 'thought', content: 'A thought' }],
    writingReady: true,
    queue: [
      ...(base.queue as Array<Record<string, unknown>>),
      { id: 'write-2', kind: 'writing', entryId: 'thought', after: {} },
    ],
  };
  const parsed = parseLocalSnapshot(legacy);
  expect(parsed.ok).toBe(true);
  if (!parsed.ok) return;
  expect(parsed.migrated).toBe(true);
  expect(parsed.data.queue).toHaveLength(1);
  expect(parsed.data.queue[0]).toMatchObject({ kind: 'workspace' });
  expect(parsed.data).not.toHaveProperty('writing');
  expect(parsed.data).not.toHaveProperty('writingReady');
});

test('snapshots stay account-isolated across the version bump', () => {
  const foreign = parseLocalSnapshot(v1Snapshot(other.id));
  expect(foreign.ok).toBe(true);
  if (foreign.ok) expect(foreign.data.account).toBe(other.id);
});

test('corrupt payloads stay unparsable', () => {
  expect(parseLocalSnapshot({ version: 3, account: owner.id }).ok).toBe(false);
  expect(parseLocalSnapshot(null).ok).toBe(false);
  expect(parseLocalSnapshot({ version: 1 }).ok).toBe(false);
});

test('the outbox drains end-time patches through the same workspace writes', async () => {
  const { local, request } = setup();
  await local.sync();
  request.mockClear();
  const task: Task = {
    id: 'block',
    title: 'Deep work',
    notes: '',
    projectId: null,
    parentId: null,
    date: '2026-11-26',
    time: '14:00',
    end_time: '15:30',
    done: false,
    completedAt: null,
    createdAt: 1,
    position: 0,
    subtasks: [],
  };
  await local.commit(() => ({ projects: [], tasks: [task] }));
  await local.sync();
  const post = request.mock.calls.find(([path]) => path === '/tasks');
  const postOptions = post?.[1] as RequestInit | undefined;
  expect(postOptions?.body).toBeTruthy();
  expect(JSON.parse(postOptions!.body as string)).toMatchObject({
    date: '2026-11-26',
    time: '14:00',
    end_time: '15:30',
  });
  // Shrinking the schedule clears the span in one diff.
  await local.commit((current) => ({
    projects: [],
    tasks: current.tasks.map((row) =>
      row.id === 'block' ? { ...row, time: '16:00', end_time: null } : row,
    ),
  }));
  await local.sync();
  const patch = request.mock.calls.find(
    ([path, options]) =>
      path === '/tasks/block' && (options as RequestInit).method === 'PATCH',
  );
  const patchOptions = patch?.[1] as RequestInit | undefined;
  expect(patchOptions?.body).toBeTruthy();
  expect(JSON.parse(patchOptions!.body as string)).toEqual({
    time: '16:00',
    end_time: null,
  });
  local.dispose();
});
