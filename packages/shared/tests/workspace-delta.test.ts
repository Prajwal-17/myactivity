import { expect, test } from 'vitest';
import {
  applyWorkspaceChange,
  deltaWorkspaceChange,
  reuseWorkspace,
} from '../src/domain/workspace-sync';
import type { Project, TaskResource } from '../src/domain/index';

/** Mirrors the store's render step: confirmed rows rebuild, then the previous
 *  render keeps identity for anything unchanged. */
const render = (previous: unknown, confirmed: unknown) =>
  reuseWorkspace(previous as never, confirmed as never);

const project: Project = {
  id: 'project',
  name: 'Health',
  color: 'green',
  archived: false,
  position: 0,
};

const resource = (overrides: Partial<TaskResource>): TaskResource => ({
  id: 'parent',
  title: 'Parent',
  notes: '',
  projectId: 'project',
  parentId: null,
  date: null,
  time: null,
  end_time: null,
  completedAt: null,
  position: 0,
  createdAt: '2026-11-26T00:00:00.000Z',
  updatedAt: '2026-11-26T00:00:00.000Z',
  ...overrides,
});

const workspace = () => {
  // Initial rows are view rows: no `updatedAt`, epoch `createdAt`.
  const view = (overrides: Partial<TaskResource>) => {
    const { updatedAt: _updatedAt, ...rest } = resource(overrides);
    return {
      ...rest,
      done: false,
      completedAt: null,
      createdAt: Date.parse('2026-11-26T00:00:00.000Z'),
    };
  };
  return {
    projects: [project],
    tasks: applyWorkspaceChange(
      { projects: [], tasks: [] },
      {
        projects: [{ id: 'project', after: project }],
        tasks: [
          { id: 'parent', after: view({}) },
          {
            id: 'child',
            after: view({ id: 'child', parentId: 'parent', position: 1 }),
          },
        ],
      },
    ).tasks,
  };
};

test('a moved root carries its children to the new project and parent', () => {
  const current = workspace();
  const delta = {
    tasks: [resource({ projectId: 'other' })],
    deletedTaskIds: [],
    projects: [],
    deletedProjectIds: [],
  };
  const change = deltaWorkspaceChange(current, delta);
  const next = applyWorkspaceChange(current, change);
  expect(next.tasks[0].projectId).toBe('other');
  expect(next.tasks[0].subtasks.map((row) => row.id)).toEqual(['child']);
  expect(next.tasks[0].subtasks[0].projectId).toBe('other');
});

test('identical rows produce no edits and keep object identity', () => {
  const current = workspace();
  const before = current.tasks[0];
  const delta = {
    tasks: [
      resource({
        completedAt: null,
        // The server reports ISO strings; the view keeps epoch numbers.
      }),
    ],
    deletedTaskIds: [],
    projects: [],
    deletedProjectIds: [],
  };
  const change = deltaWorkspaceChange(current, delta);
  expect(change.tasks).toEqual([]);
  const next = render(current, applyWorkspaceChange(current, change));
  expect(next.tasks[0]).toBe(before);
});

test('tombstones remove rows and a deleted project detaches its tasks', () => {
  const current = workspace();
  const delta = {
    tasks: [],
    deletedTaskIds: ['parent'],
    projects: [],
    deletedProjectIds: ['project'],
  };
  const next = applyWorkspaceChange(
    current,
    deltaWorkspaceChange(current, delta),
  );
  expect(next.tasks).toEqual([]);
  expect(next.projects).toEqual([]);
});

test('a completed remote row flips the local done state', () => {
  const current = workspace();
  const delta = {
    tasks: [
      resource({
        completedAt: '2026-11-27T09:00:00.000Z',
        updatedAt: '2026-11-27T09:00:00.000Z',
      }),
    ],
    deletedTaskIds: [],
    projects: [],
    deletedProjectIds: [],
  };
  const next = applyWorkspaceChange(
    current,
    deltaWorkspaceChange(current, delta),
  );
  expect(next.tasks[0].done).toBe(true);
  expect(next.tasks[0].completedAt).toBe(
    Date.parse('2026-11-27T09:00:00.000Z'),
  );
});
