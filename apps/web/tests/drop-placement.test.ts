import { describe, expect, it } from 'vitest';
import { taskDropPlacement } from '../src/features/workspace/drop-placement';
import { moveTaskHierarchy } from '@myactivity/shared/domain/task-hierarchy';
import type { Task } from '@myactivity/shared/domain';

const rect = { top: 100, left: 20, width: 700, height: 44 };
const task = (id: string): Task => ({
  id,
  title: id,
  notes: '',
  projectId: null,
  parentId: null,
  date: null,
  time: null,
  done: false,
  completedAt: null,
  createdAt: 1,
  position: 0,
  subtasks: [],
});

describe('task drop placement', () => {
  it('keeps parent tasks at the top level when dropped over a title', () => {
    const placement = taskDropPlacement({ x: 120, y: 122 }, rect);
    expect(placement).toBe('after');
    const result = moveTaskHierarchy(
      [task('source'), task('parent')],
      { kind: 'task', taskId: 'source' },
      { kind: 'task', taskId: 'parent', placement },
    );
    expect(result?.map((item) => item.id)).toEqual(['parent', 'source']);
    expect(result?.every((item) => item.subtasks.length === 0)).toBe(true);
  });
  it('moves an existing child into an empty parent', () => {
    const source = task('source');
    source.subtasks = [{ id: 'child', title: 'Child', done: false }];
    const result = moveTaskHierarchy(
      [source, task('parent')],
      { kind: 'subtask', taskId: 'source', subtaskId: 'child' },
      {
        kind: 'task',
        taskId: 'parent',
        placement: taskDropPlacement({ x: 120, y: 122 }, rect, true),
      },
    );
    expect(result?.[0].subtasks).toEqual([]);
    expect(result?.[1].subtasks[0].id).toBe('child');
  });
  it('keeps row edges and the left gutter available for reordering', () => {
    expect(taskDropPlacement({ x: 120, y: 103 }, rect)).toBe('before');
    expect(taskDropPlacement({ x: 120, y: 142 }, rect)).toBe('after');
    expect(taskDropPlacement({ x: 30, y: 120 }, rect)).toBe('before');
    expect(taskDropPlacement({ x: 30, y: 124 }, rect)).toBe('after');
  });
});
