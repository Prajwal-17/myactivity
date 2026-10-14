import { describe, expect, test } from 'vitest';
import type { Task, Workspace } from '@todo/domain';
import { taskWriteSchema } from '@todo/domain';
import { saveTask } from '../src/features/tasks/save-task';
import { removeTask, toggleTask } from '../src/features/tasks/task-actions';
import { normalizeOrder, workspaceChange } from '@todo/domain/workspace-sync';
import { markdownSegments } from '../src/lib/markdown';
import { validateApiOrigin } from '../src/lib/config';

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
