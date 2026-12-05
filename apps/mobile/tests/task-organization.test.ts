import { describe, expect, test } from 'vitest';
import type { Task } from '@myactivity/shared/domain';
import { reorderTaskRows } from '../src/features/tasks/task-actions';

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

describe('task organization', () => {
  test('date drop moves by ID, keeps filtered rows and applies the target date', () => {
    const tasks = [
      task('one', { date: '2026-12-06', time: '09:00' }),
      task('hidden'),
      task('two', { date: '2026-12-07' }),
    ];
    const result = reorderTaskRows(tasks, ['one', 'two'], 'one', 'two', 'date');
    expect(result.map(({ id }) => id)).toEqual(['hidden', 'two', 'one']);
    expect(result[2]).toMatchObject({ date: '2026-12-07', time: '09:00' });
    expect(result[0]).toBe(tasks[1]);
  });
  test('project drop clears the old section while preserving schedule and children', () => {
    const tasks = [
      task('one', {
        projectId: 'old',
        headingId: 'old-heading',
        date: '2026-12-06',
        subtasks: [{ id: 'child', title: 'Child', done: false }],
      }),
      task('two', { projectId: 'new' }),
    ];
    const result = reorderTaskRows(
      tasks,
      ['one', 'two'],
      'one',
      'two',
      'project',
    );
    expect(result[1]).toMatchObject({
      projectId: 'new',
      headingId: null,
      date: '2026-12-06',
      subtasks: [{ id: 'child' }],
    });
  });
  test('stale targets and same-row drops do not change tasks', () => {
    const tasks = [task('one'), task('two')];
    expect(
      reorderTaskRows(tasks, ['one', 'two'], 'one', 'missing', 'project'),
    ).toBe(tasks);
    expect(reorderTaskRows(tasks, ['one', 'two'], 'one', 'one', 'date')).toBe(
      tasks,
    );
  });
});
