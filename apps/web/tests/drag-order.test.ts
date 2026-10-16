import { describe, expect, it } from 'vitest';
import {
  normalizeOrder,
  workspaceChange,
  applyWorkspaceChange,
  WorkspaceSync,
} from '@myactivity/shared/domain/workspace-sync';
import { moveTaskHierarchy } from '@myactivity/shared/domain/task-hierarchy';
import { reorderVisibleTasks } from '@myactivity/shared/domain/task-order';
import { persistWorkspaceChange } from '../src/lib/workspace-persistence';
import type { Task, Workspace } from '@myactivity/shared/domain';

const task = (i: number): Task => ({
  id: `task-${i}`,
  title: `Task ${i}`,
  notes: 'Keep notes',
  projectId: null,
  parentId: null,
  date: '2026-10-07',
  time: null,
  done: false,
  completedAt: null,
  createdAt: 1000,
  position: i * 1024,
  subtasks: [],
});
const fixture = (size = 40): Workspace => ({
  projects: [],
  tasks: Array.from({ length: size }, (_, i) => task(i)),
});
const changes = (before: Workspace, tasks: Task[], movedId: string) =>
  workspaceChange(
    before,
    normalizeOrder(before, { ...before, tasks }, movedId),
  );

describe('drag order persistence', () => {
  it('every single-row placement writes only the dragged row and survives reload ordering', () => {
    const before = fixture();
    for (let from = 0; from < before.tasks.length; from++) {
      for (let to = 0; to < before.tasks.length; to++) {
        if (from === to) continue;
        const id = before.tasks[from].id;
        const after = [...before.tasks];
        after.splice(to, 0, ...after.splice(from, 1));
        const change = changes(before, after, id);
        expect(change.tasks.map((row) => row.id)).toEqual([id]);
        expect(Object.keys(change.tasks[0].patch!)).toEqual(['position']);
        expect(
          applyWorkspaceChange(before, change).tasks.map((row) => row.id),
        ).toEqual(after.map((row) => row.id));
      }
    }
  });

  it('a date/project move and placement are one sparse PATCH, not a workspace rewrite', async () => {
    const before = fixture();
    const source = before.tasks[0];
    const scheduled = before.tasks.map((row) =>
      row.id === source.id
        ? { ...row, date: '2026-10-08', projectId: 'work' }
        : row,
    );
    const next = moveTaskHierarchy(
      scheduled,
      { kind: 'task', taskId: source.id },
      { kind: 'task', taskId: 'task-30', placement: 'after' },
    )!;
    const change = changes(before, next, source.id);
    const calls: { path: string; body: Record<string, unknown> }[] = [];
    await persistWorkspaceChange(
      change,
      () => {},
      async (path, options) => {
        calls.push({ path, body: JSON.parse(String(options.body)) });
      },
    );
    expect(calls).toHaveLength(1);
    expect(calls[0].path).toBe('/tasks/task-0');
    expect(calls[0].body).toEqual({
      date: '2026-10-08',
      projectId: 'work',
      position: expect.any(Number),
    });
    expect(applyWorkspaceChange(before, change).tasks[30].id).toBe(source.id);
  });

  it('hidden tasks keep both their ranks and relative order', () => {
    const before = fixture();
    const visible = ['task-0', 'task-10', 'task-20', 'task-30'];
    const next = reorderVisibleTasks(
      before.tasks,
      visible,
      'task-0',
      'task-30',
    );
    const change = changes(before, next, 'task-0');
    expect(change.tasks.map((row) => row.id)).toEqual(['task-0']);
    expect(next.filter((row) => row.id !== 'task-0')).toEqual(
      before.tasks.slice(1),
    );
  });

  it('unrelated legacy duplicate ranks do not trigger global renumbering', () => {
    const before = fixture();
    before.tasks[4].position = before.tasks[3].position;
    const next = moveTaskHierarchy(
      before.tasks,
      { kind: 'task', taskId: 'task-0' },
      { kind: 'task', taskId: 'task-30', placement: 'after' },
    )!;
    expect(changes(before, next, 'task-0').tasks.map((row) => row.id)).toEqual([
      'task-0',
    ]);
  });

  it('repairs only the destination gap when neighbouring ranks tie or exhaust precision', () => {
    for (const ranks of [
      [0, 1024, 1024, 2048, 3072],
      [0, 1, 1 + Number.EPSILON, 2, 3],
    ]) {
      const before = fixture(5);
      before.tasks.forEach((row, i) => {
        row.position = ranks[i];
      });
      const next = [
        before.tasks[0],
        before.tasks[1],
        before.tasks[4],
        before.tasks[2],
        before.tasks[3],
      ];
      const change = changes(before, next, 'task-4');
      expect(change.tasks).toHaveLength(2);
      expect(change.tasks.some((row) => row.id === 'task-0')).toBe(false);
      expect(change.tasks.some((row) => row.id === 'task-3')).toBe(false);
      expect(
        applyWorkspaceChange(before, change).tasks.map((row) => row.id),
      ).toEqual(next.map((row) => row.id));
    }
  });

  it('subtask reordering changes one child and never renumbers roots', () => {
    const before = fixture();
    before.tasks[0].subtasks = [task(100), task(101), task(102)];
    const next = moveTaskHierarchy(
      before.tasks,
      { kind: 'subtask', taskId: 'task-0', subtaskId: 'task-100' },
      {
        kind: 'subtask',
        taskId: 'task-0',
        subtaskId: 'task-102',
        placement: 'after',
      },
    )!;
    const change = changes(before, next, 'task-100');
    expect(change.tasks.map((row) => row.id)).toEqual(['task-100']);
    expect(
      applyWorkspaceChange(before, change).tasks[0].subtasks.map(
        (row) => row.id,
      ),
    ).toEqual(['task-101', 'task-102', 'task-100']);
  });

  it('a no-op drop does not write anything', () => {
    const before = fixture();
    const next = moveTaskHierarchy(
      before.tasks,
      { kind: 'task', taskId: 'task-0' },
      { kind: 'task', taskId: 'task-1', placement: 'before' },
    )!;
    expect(changes(before, next, 'task-0').tasks).toEqual([]);
  });

  it('rapid drags of the same task save in order, including after the first save fails', async () => {
    const before = fixture(5);
    let current = before;
    const pending: { save: () => void; fail: () => void }[] = [];
    const sync = new WorkspaceSync(
      before,
      (change, saved) =>
        new Promise((resolve, reject) =>
          pending.push({
            save: () => {
              saved(change);
              resolve();
            },
            fail: () => reject(new Error('offline')),
          }),
        ),
      (next) => {
        current = next;
      },
      () => {},
    );
    const first = sync.enqueue(
      changes(
        current,
        [
          current.tasks[1],
          current.tasks[2],
          current.tasks[0],
          current.tasks[3],
          current.tasks[4],
        ],
        'task-0',
      ),
    );
    const secondTasks = [
      ...current.tasks.filter((row) => row.id !== 'task-0'),
      current.tasks.find((row) => row.id === 'task-0')!,
    ];
    const second = sync.enqueue(changes(current, secondTasks, 'task-0'));
    expect(pending).toHaveLength(1);
    pending[0].fail();
    expect(await first).toBe(false);
    expect(pending).toHaveLength(2);
    pending[1].save();
    expect(await second).toBe(true);
    expect(current.tasks.map((row) => row.id)).toEqual([
      'task-1',
      'task-2',
      'task-3',
      'task-4',
      'task-0',
    ]);
  });
});
