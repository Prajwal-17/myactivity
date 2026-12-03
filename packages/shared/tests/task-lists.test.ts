import { describe, expect, it } from 'vitest';
import { matchesTaskList, orderTaskList } from '../src/domain/task-lists';
import type { Task } from '../src/domain/types';

describe('task list ordering', () => {
  it('orders Today by most recent date while preserving order within a date', () => {
    const tasks = [
      { id: 'older', date: '2026-12-01' },
      { id: 'evening', date: '2026-12-03', time: '18:00' },
      { id: 'yesterday', date: '2026-12-02' },
      { id: 'morning', date: '2026-12-03', time: '09:00' },
      { id: 'untimed', date: '2026-12-03', time: null },
    ] as Task[];

    orderTaskList(tasks, 'today');

    expect(tasks.map((task) => task.id)).toEqual([
      'evening',
      'morning',
      'untimed',
      'yesterday',
      'older',
    ]);
  });
});

describe('Someday', () => {
  it('contains only unscheduled tasks without a project', () => {
    const inSomeday = (projectId: string | null, date: string | null) =>
      matchesTaskList(
        { projectId, date } as Task,
        'someday',
        '2026-12-03',
        '2026-12-04',
      );

    expect(inSomeday(null, null)).toBe(true);
    expect(inSomeday(null, '2026-12-02')).toBe(false);
    expect(inSomeday(null, '2026-12-03')).toBe(false);
    expect(inSomeday(null, '2026-12-04')).toBe(false);
    expect(inSomeday('project', null)).toBe(false);
    expect(inSomeday('project', '2026-12-03')).toBe(false);
  });
});
