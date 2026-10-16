import { describe, expect, it } from 'vitest';
import {
  applyWorkspaceChange,
  normalizeOrder,
  workspaceChange,
  WorkspaceSync,
} from '@myactivity/shared/domain/workspace-sync';
import { persistWorkspaceChange } from '../src/lib/workspace-persistence';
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

function harness(workspace: Workspace = initial()) {
  let current = workspace;
  let count = 0;
  const calls: { change: any; success: () => void; fail: () => void }[] = [];
  const errors: unknown[] = [];
  const sync = new WorkspaceSync(
    workspace,
    (change, saved) =>
      new Promise<void>((resolve, reject) =>
        calls.push({
          change,
          success: () => {
            saved(change);
            resolve();
          },
          fail: () => reject(new Error('Save failed')),
        }),
      ),
    (next, pending) => {
      current = next;
      count = pending;
    },
    (error) => errors.push(error),
  );
  return {
    sync,
    calls,
    errors,
    get current() {
      return current;
    },
    get count() {
      return count;
    },
    edit: (id: string, patch: Record<string, unknown>) =>
      sync.enqueue(
        changed(current, {
          ...current,
          tasks: current.tasks.map((row: any) =>
            row.id === id ? { ...row, ...patch } : row,
          ),
        }),
      ),
  };
}

describe('workspace-sync', () => {
  it('keeps unchanged rows and arrays stable when a save is acknowledged', async () => {
    const before = initial();
    const h = harness(before);
    const save = h.edit('a', { notes: 'A new note' });
    expect(h.current.tasks[1]).toBe(before.tasks[1]);
    expect(h.current.tasks[2]).toBe(before.tasks[2]);
    const optimistic = h.current;
    h.calls[0].success();
    await save;
    expect(h.current.tasks).toBe(optimistic.tasks);
    expect(h.current.projects).toBe(optimistic.projects);
    expect(h.count).toBe(0);
  });

  it('updates the edited subtask while retaining its siblings and unrelated parents', async () => {
    const seed = initial();
    seed.tasks[0].subtasks = [
      { id: 'child-a', title: 'First child', done: false, position: 0 },
      { id: 'child-b', title: 'Second child', done: false, position: 1024 },
    ];
    const before = applyWorkspaceChange(seed, { tasks: [], projects: [] });
    const h = harness(before);
    const next = {
      ...before,
      tasks: before.tasks.map((row) =>
        row.id === 'a'
          ? {
              ...row,
              subtasks: row.subtasks.map((child) =>
                child.id === 'child-a'
                  ? { ...child, title: 'Updated child' }
                  : child,
              ),
            }
          : row,
      ),
    };
    const save = h.sync.enqueue(changed(before, next));
    expect(h.current.tasks[0].subtasks[1]).toBe(before.tasks[0].subtasks[1]);
    expect(h.current.tasks[1]).toBe(before.tasks[1]);
    const optimistic = h.current;
    h.calls[0].success();
    await save;
    expect(h.current.tasks).toBe(optimistic.tasks);
    expect(h.current.tasks[0].subtasks[0].title).toBe('Updated child');
  });

  it('project-only changes do not invalidate task arrays', async () => {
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
    const h = harness(before);
    const save = h.sync.enqueue(
      changed(before, {
        ...before,
        projects: [{ ...before.projects[0], name: 'Renamed' }],
      }),
    );
    expect(h.current.tasks).toBe(before.tasks);
    h.calls[0].success();
    await save;
    expect(h.current.tasks).toBe(before.tasks);
    expect(h.current.projects[0].name).toBe('Renamed');
  });

  it('a failed edit rolls back only its row and retains unrelated row references', async () => {
    const before = initial();
    const h = harness(before);
    const save = h.edit('a', { title: 'Unsaved' });
    h.calls[0].fail();
    expect(await save).toBe(false);
    expect(h.current.tasks[0].title).toBe('a');
    expect(h.current.tasks[1]).toBe(before.tasks[1]);
    expect(h.current.tasks[2]).toBe(before.tasks[2]);
  });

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

  it('unrelated saves start concurrently and a failure keeps the successful change', async () => {
    const h = harness();
    const a = h.edit('a', { title: 'First change' });
    const b = h.edit('b', { notes: 'Keep this note' });
    expect(h.calls.length).toBe(2);
    expect(h.count).toBe(2);
    h.calls[1].success();
    await b;
    h.calls[0].fail();
    expect(await a).toBe(false);
    expect((h.current.tasks[0] as any).title).toBe('a');
    expect((h.current.tasks[1] as any).notes).toBe('Keep this note');
    expect(h.count).toBe(0);
  });

  it('same-task edits keep click order and rebase after an earlier failure', async () => {
    const h = harness();
    const a = h.edit('a', { title: 'Will fail' });
    const b = h.edit('a', { notes: 'Later note' });
    expect(h.calls.length).toBe(1);
    h.calls[0].fail();
    await a;
    expect(h.calls.length).toBe(2);
    expect((h.current.tasks[0] as any).title).toBe('a');
    expect((h.current.tasks[0] as any).notes).toBe('Later note');
    h.calls[1].success();
    await b;
    expect((h.current.tasks[0] as any).title).toBe('a');
    expect((h.current.tasks[0] as any).notes).toBe('Later note');
  });

  it('a later note edit does not carry a failed project move into its children', async () => {
    const before: any = initial();
    before.projects = [
      { id: 'p', name: 'Project', color: 'blue', position: 0 },
    ];
    before.tasks[0].subtasks = [
      { id: 'child', title: 'Child', done: false, position: 0 },
    ];
    const h = harness(before);
    const move = h.edit('a', { projectId: 'p' });
    const note = h.edit('a', { notes: 'Keep this note' });
    h.calls[0].fail();
    await move;
    h.calls[1].success();
    await note;
    expect(h.current.tasks[0].projectId).toBe(null);
    expect((h.current.tasks[0] as any).subtasks[0].projectId).toBe(null);
  });

  it('delete then undo waits for deletion and restores the original tree', async () => {
    const before: any = initial();
    before.tasks[0].subtasks = [
      { id: 'child', title: 'A step', done: false, position: 0 },
    ];
    const h = harness(before);
    const deletion = h.sync.enqueue(
      changed(h.current, { ...h.current, tasks: h.current.tasks.slice(1) }),
    );
    const undo = h.sync.enqueue(
      changed(h.current, {
        ...h.current,
        tasks: [before.tasks[0], ...h.current.tasks],
      }),
    );
    expect(h.calls.length).toBe(1);
    h.calls[0].success();
    await deletion;
    expect(h.calls.length).toBe(2);
    h.calls[1].success();
    await undo;
    expect(h.current.tasks[0].id).toBe('a');
    expect((h.current.tasks[0] as any).subtasks[0].id).toBe('child');
  });

  it('creating a project completes before a dependent task save starts', async () => {
    const h = harness();
    const project = {
      id: 'p',
      name: 'New project',
      color: 'blue',
      position: 0,
    };
    const creation = h.sync.enqueue(
      changed(h.current, { ...h.current, projects: [project as any] }),
    );
    const move = h.edit('a', { projectId: 'p' });
    expect(h.calls.length).toBe(1);
    h.calls[0].success();
    await creation;
    expect(h.calls.length).toBe(2);
    h.calls[1].success();
    await move;
    expect((h.current.tasks[0] as any).projectId).toBe('p');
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

  it('partial hierarchy writes keep children while the parent is demoted', async () => {
    const before: any = initial();
    before.tasks[0].subtasks = [
      { id: 'child', title: 'A step', done: false, position: 0 },
    ];
    const next = {
      projects: [],
      tasks: [
        {
          ...before.tasks[1],
          subtasks: [before.tasks[0], ...before.tasks[0].subtasks],
        },
        before.tasks[2],
      ],
    };
    let current: any;
    const sync = new WorkspaceSync(
      before,
      async (change, saved) => {
        for (const edit of change.tasks) {
          saved({ tasks: [edit], projects: [] });
          await tick();
        }
      },
      (next) => {
        current = next;
      },
      () => {},
    );
    await sync.enqueue(changed(before, next));
    expect(current.tasks[0].subtasks.map((row: any) => row.id)).toEqual([
      'a',
      'child',
    ]);
  });
});
