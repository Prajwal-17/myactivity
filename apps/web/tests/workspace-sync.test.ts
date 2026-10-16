import { describe, expect, it } from 'vitest';
import {
  applyWorkspaceChange,
  normalizeOrder,
  workspaceChange,
} from '@myactivity/shared/domain/workspace-sync';
import { persistWorkspaceChange } from '@myactivity/shared/api/persistence';
import type { Workspace } from '@myactivity/shared/domain';

const task = (
  id: string,
  position: number,
  extra: Record<string, unknown> = {},
) => ({
  id,
  position,
  title: id,
  notes: '',
  projectId: null,
  parentId: null,
  date: null,
  time: null,
  done: false,
  completedAt: null,
  createdAt: 123456789,
  subtasks: [],
  ...extra,
});

const initial = (): Workspace => ({
  projects: [],
  tasks: [task('a', 0), task('b', 1024), task('c', 2048)] as any,
});

const tick = () => new Promise((resolve) => setImmediate(resolve));
const changed = (before: Workspace, next: Workspace) =>
  workspaceChange(before, normalizeOrder(before, next));

describe('workspace-sync', () => {
  it('deleting an early task sends one DELETE, without renumbering later tasks', async () => {
    const before = initial();
    const change = changed(before, { ...before, tasks: before.tasks.slice(1) });
    const calls: any[] = [];
    await persistWorkspaceChange(
      change,
      () => {},
      async (path, options) => {
        calls.push([path, (options as any).method]);
      },
    );
    expect(calls).toEqual([['/tasks/a', 'DELETE']]);
  });

  it('legacy equal ranks do not create extra saves on completion or deletion', () => {
    const before: Workspace = {
      projects: [],
      tasks: [task('a', 0), task('b', 0), task('c', 0)] as any,
    };
    expect(
      changed(before, { ...before, tasks: before.tasks.slice(1) }).tasks.length,
    ).toBe(1);
    expect(
      changed(before, {
        ...before,
        tasks: before.tasks.map((row: any) =>
          row.id === 'a' ? { ...row, done: true } : row,
        ),
      }).tasks.length,
    ).toBe(1);
  });

  it('task and project updates send only fields the user changed', async () => {
    const before: Workspace = {
      ...initial(),
      projects: [
        {
          id: 'p',
          name: 'Project',
          color: 'blue',
          position: 0,
          archived: false,
        },
      ],
    };
    const next: Workspace = {
      tasks: before.tasks.map((row: any) =>
        row.id === 'a' ? { ...row, title: 'Renamed' } : row,
      ),
      projects: [{ ...before.projects[0], color: 'green' }],
    };
    const calls: any[] = [];
    await persistWorkspaceChange(
      changed(before, next),
      () => {},
      async (path, options) => {
        calls.push([path, JSON.parse((options as any).body)]);
      },
    );
    expect(calls).toEqual([
      ['/projects/p', { color: 'green' }],
      ['/tasks/a', { title: 'Renamed' }],
    ]);
  });

  it('project deletion and moves use the server cascade instead of one request per child', async () => {
    const before: any = {
      projects: [{ id: 'p', name: 'Project', color: 'green', position: 0 }],
      tasks: [
        task('a', 0, {
          projectId: 'p',
          subtasks: [{ id: 'child', title: 'Child', done: false, position: 0 }],
        }),
      ],
    };
    const next = {
      projects: [],
      tasks: [{ ...before.tasks[0], projectId: null }],
    };
    const calls: any[] = [];
    const deletion = changed(before, next);
    let confirmed = before;
    await persistWorkspaceChange(
      deletion,
      (part) => {
        confirmed = applyWorkspaceChange(confirmed, part);
      },
      async (path, options) => {
        calls.push([path, (options as any).method]);
      },
    );
    expect(calls).toEqual([['/projects/p', 'DELETE']]);
    expect(confirmed.tasks[0].projectId).toBe(null);
    calls.length = 0;
    await persistWorkspaceChange(
      changed(before, { ...next, projects: before.projects }),
      () => {},
      async (path, options) => {
        calls.push([path, (options as any).method]);
      },
    );
    expect(calls).toEqual([['/tasks/a', 'PATCH']]);
  });

  it('failed project deletion does not confirm unsaved cascading task changes', async () => {
    const before: any = {
      projects: [{ id: 'p', name: 'Project', color: 'green', position: 0 }],
      tasks: [task('a', 0, { projectId: 'p' })],
    };
    const parts: any[] = [];
    await expect(
      persistWorkspaceChange(
        changed(before, {
          projects: [],
          tasks: [{ ...before.tasks[0], projectId: null }],
        }),
        (part) => parts.push(part),
        async () => {
          throw new Error('Delete failed');
        },
      ),
    ).rejects.toThrow();
    expect(parts).toEqual([]);
  });

  it('reordering and hierarchy moves persist ranks while preserving task details', () => {
    const before = initial();
    const reordered = normalizeOrder(before, {
      ...before,
      tasks: [before.tasks[2], before.tasks[0], before.tasks[1]],
    });
    expect(
      applyWorkspaceChange(
        before,
        workspaceChange(before, reordered),
      ).tasks.map((row) => row.id),
    ).toEqual(['c', 'a', 'b']);
    const nested = normalizeOrder(before, {
      ...before,
      tasks: [
        { ...before.tasks[1], subtasks: [before.tasks[0] as any] } as any,
        before.tasks[2],
      ],
    });
    const result = applyWorkspaceChange(
      before,
      workspaceChange(before, nested),
    );
    expect((result.tasks[0] as any).subtasks[0].id).toBe('a');
    expect((result.tasks[0] as any).subtasks[0].createdAt).toBe(
      (before.tasks[0] as any).createdAt,
    );
  });

  it('reordering visible slots preserves the saved ranks of hidden tasks', () => {
    const before: any = initial();
    before.tasks = before.tasks.map((row: any, i: number) => ({
      ...row,
      position: i * 10 + 100,
    }));
    const change = changed(before, {
      ...before,
      tasks: [before.tasks[2], before.tasks[1], before.tasks[0]],
    });
    expect(change.tasks.map((edit) => edit.id)).toEqual(['c', 'a']);
    expect(
      (applyWorkspaceChange(before, change).tasks[1] as any).position,
    ).toBe(110);
  });

  it('rank writes settle all responses before reporting a partial failure', async () => {
    const before = initial();
    const change = changed(before, {
      ...before,
      tasks: [before.tasks[2], before.tasks[1], before.tasks[0]],
    });
    const calls: {
      path: string;
      resolve: (v: unknown) => void;
      reject: (e: unknown) => void;
    }[] = [];
    const parts: any[] = [];
    let finished = false;
    const save = persistWorkspaceChange(
      change,
      (part) => parts.push(part),
      (path) =>
        new Promise((resolve, reject) =>
          calls.push({ path, resolve: resolve as any, reject }),
        ),
    ).catch(() => {
      finished = true;
    });
    expect(calls.length).toBe(2);
    calls[0].reject(new Error('One rank failed'));
    await tick();
    expect(finished).toBe(false);
    calls[1].resolve({ ok: true });
    await save;
    expect(parts.length).toBe(1);
  });
});
