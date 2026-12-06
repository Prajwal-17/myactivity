import { persistWorkspaceChange } from '@myactivity/shared/api/persistence';
import {
  normalizeOrder,
  workspaceChange,
} from '@myactivity/shared/domain/workspace-sync';
import { describe, expect, test } from 'vitest';
import type { Task, Workspace } from '@myactivity/shared/domain';
import { taskWriteSchema } from '@myactivity/shared/domain';
import {
  applyTaskEdit,
  prepareDraftSubtasks,
  saveTask,
} from '../src/features/tasks/save-task';
import { removeTask, toggleTask } from '../src/features/tasks/task-actions';
import {
  canDeferTask,
  taskSchedulePatch,
} from '../src/features/tasks/task-scheduling';
import { markdownSegments } from '../src/lib/markdown';
import { validateApiOrigin } from '../src/lib/config';
import { isDevelopmentApiOrigin } from '@myactivity/shared/api/development';

const task = (id: string, patch: Partial<Task> = {}): Task => ({
  id,
  title: id,
  notes: '',
  parentId: null,
  projectId: null,
  date: null,
  time: null,
  completedAt: null,
  done: false,
  createdAt: 1,
  position: 0,
  subtasks: [],
  ...patch,
});
describe('native task workflows use shared hierarchy and sync rules', () => {
  test('date changes preserve existing times and clearing removes the time', () => {
    const current = task('scheduled', { time: '09:30' });
    expect(
      taskSchedulePatch(current, { kind: 'date', date: '2026-12-31' }),
    ).toEqual({
      date: '2026-12-31',
      time: '09:30',
    });
    expect(taskSchedulePatch(current, { kind: 'date', date: null })).toEqual({
      date: null,
      time: null,
    });
    const evening = taskSchedulePatch(current, {
      kind: 'evening',
      date: '2026-12-06',
    });
    expect(evening).toEqual({ date: '2026-12-06', time: '18:00' });
    expect(
      taskSchedulePatch(evening, { kind: 'today', date: '2026-12-06' }),
    ).toEqual({
      date: '2026-12-06',
      time: null,
    });
  });

  test('deferring an eligible task sets Someday and clears its schedule', () => {
    const current = task('scheduled', { time: '09:30' });
    expect(canDeferTask(current)).toBe(true);
    expect(canDeferTask(task('project-task', { projectId: 'project' }))).toBe(
      false,
    );
    expect(canDeferTask(task('child', { parentId: 'parent' }))).toBe(false);
    expect(taskSchedulePatch(current, { kind: 'someday' })).toEqual({
      date: null,
      time: null,
      undatedList: 'someday',
    });
  });

  test('sparse edits preserve concurrent changes and never recreate deleted tasks', () => {
    const latest: Workspace = {
      projects: [],
      tasks: [
        task('edited', {
          date: '2026-12-05',
          time: '09:30',
          position: 20,
          subtasks: [{ id: 'new-child', title: 'New child', done: false }],
        }),
      ],
    };
    const next = applyTaskEdit(latest, 'edited', { notes: 'Android notes' });
    expect(next.tasks[0]).toMatchObject({
      notes: 'Android notes',
      date: '2026-12-05',
      time: '09:30',
      position: 20,
      subtasks: [{ id: 'new-child' }],
    });
    expect(() =>
      applyTaskEdit({ projects: [], tasks: [] }, 'edited', {
        notes: 'late edit',
      }),
    ).toThrow('no longer available');
  });

  test('saving an older editor snapshot retains the current reordered rank', () => {
    const previous: Workspace = {
      projects: [],
      tasks: [
        task('other', { position: 10 }),
        task('edited', { position: 20 }),
      ],
    };
    const next = saveTask(
      previous,
      task('edited', { position: 0, title: 'New title' }),
    );
    expect(next.tasks[1]).toMatchObject({ position: 20, title: 'New title' });
  });
  test('moving a task into another task preserves its children', () => {
    const source = task('source', {
      subtasks: [{ id: 'child', title: 'Child', done: false }],
    });
    const previous: Workspace = {
      projects: [],
      tasks: [source, task('target')],
    };
    const next = saveTask(previous, {
      ...source,
      parentId: 'target',
      notes: 'Preserved',
    });
    expect(next.tasks.map((task) => task.id)).toEqual(['target']);
    expect(next.tasks[0].subtasks.map((task) => task.id)).toEqual([
      'source',
      'child',
    ]);
    expect(next.tasks[0].subtasks[0].notes).toBe('Preserved');
  });
  test('promotion retains explicit scheduling and content', () => {
    const previous: Workspace = {
      projects: [],
      tasks: [
        task('parent', {
          date: '2026-10-15',
          subtasks: [{ id: 'child', title: 'Child', done: false }],
        }),
      ],
    };
    const next = saveTask(
      previous,
      task('child', { notes: 'Note', projectId: null }),
    );
    expect(next.tasks.map((task) => task.id)).toEqual(['parent', 'child']);
    expect(next.tasks[1]).toMatchObject({
      date: null,
      notes: 'Note',
      parentId: null,
    });
    expect(next.tasks[0].subtasks).toEqual([]);
  });
  test('creating a child inherits its parent project', () => {
    const previous = {
      projects: [],
      tasks: [task('parent', { projectId: 'project' })],
    };
    const next = saveTask(previous, task('child', { parentId: 'parent' }));
    const change = workspaceChange(previous, normalizeOrder(previous, next));
    expect(change.tasks[0].after).toMatchObject({
      id: 'child',
      parentId: 'parent',
      projectId: 'project',
    });
  });
  test('a new task saves all draft subtasks in order, including the last typed row', async () => {
    const previous: Workspace = { projects: [], tasks: [] };
    const children = [
      { id: 'first', title: ' First step ', done: true },
      { id: 'blank', title: '  ', done: false },
      { id: 'last', title: 'Last step', done: false },
    ];
    const parent = task('parent', {
      projectId: 'project',
      subtasks: prepareDraftSubtasks(children, 'parent', 'project'),
    });
    const next = normalizeOrder(previous, saveTask(previous, parent));
    const writes: Record<string, unknown>[] = [];
    await persistWorkspaceChange(
      workspaceChange(previous, next),
      () => {},
      async (_path, options) => {
        writes.push(JSON.parse(String(options.body)));
      },
    );
    expect(writes.map((row) => row.id)).toEqual(['parent', 'first', 'last']);
    expect(writes[1]).toMatchObject({
      title: 'First step',
      parentId: 'parent',
      projectId: 'project',
      position: 0,
    });
    expect(writes[1].completedAt).toBeTruthy();
    expect(writes[2]).toMatchObject({
      title: 'Last step',
      parentId: 'parent',
      projectId: 'project',
      completedAt: null,
    });
    expect(Number(writes[2].position)).toBeGreaterThan(
      Number(writes[1].position),
    );
    expect(children[0].title).toBe(' First step ');
    expect(
      prepareDraftSubtasks(children, 'parent', null).map((row) => row.id),
    ).toEqual(['first', 'last']);
  });
  test('independent edits and subtask completion do not alter other rows', () => {
    const other = task('other');
    const parent = task('parent', {
      subtasks: [{ id: 'child', title: 'Child', done: false }],
    });
    const previous = { projects: [], tasks: [parent, other] };
    const completed = toggleTask(previous, parent.subtasks[0]);
    expect(completed.tasks[1]).toEqual(other);
    expect(completed.tasks[0].subtasks[0].done).toBe(true);
    expect(removeTask(completed, 'child').tasks[0].subtasks).toEqual([]);
  });
  test('a time cannot survive removal of its date', () => {
    const {
      createdAt: _created,
      done: _done,
      subtasks: _children,
      ...value
    } = task('task', { time: '10:00' });
    expect(taskWriteSchema.safeParse(value).success).toBe(false);
    expect(taskWriteSchema.safeParse({ ...value, time: null }).success).toBe(
      true,
    );
  });
});
test('Markdown checklists map to exact source lines without treating code as tasks', () => {
  const segments = markdownSegments(
    '# Plan\n\n- [ ] First\n```md\n- [x] Code\n```\n- [x] Last',
  );
  expect(segments.filter((segment) => segment.kind === 'task')).toEqual([
    { kind: 'task', checked: false, text: 'First', line: 3 },
    { kind: 'task', checked: true, text: 'Last', line: 7 },
  ]);
});
test('backend configuration rejects insecure remote hosts and credential URLs', () => {
  for (const value of [
    'http://remote.test',
    'https://user:password@example.test',
    'https://example.test/api',
    'file:///secret',
    'invalid',
  ])
    expect(validateApiOrigin(value).error).toBeTruthy();
  expect(validateApiOrigin('https://example.test').origin).toBe(
    'https://example.test',
  );
  expect(validateApiOrigin('http://127.0.0.1:3000').error).toBeNull();
});
test('email entry only probes the isolated loopback backend or exact development tunnel', () => {
  expect(
    isDevelopmentApiOrigin('https://myactivity-dev-tunnel.prajwal.sh'),
  ).toBe(true);
  expect(isDevelopmentApiOrigin('http://127.0.0.1:3000')).toBe(true);
  for (const origin of [
    'https://myactivity.prajwal.sh',
    'https://myactivity-dev-tunnel.prajwal.sh.evil.test',
    'https://user@myactivity-dev-tunnel.prajwal.sh',
    'http://myactivity-dev-tunnel.prajwal.sh',
  ])
    expect(isDevelopmentApiOrigin(origin)).toBe(false);
});
