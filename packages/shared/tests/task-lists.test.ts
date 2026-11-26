import { describe, expect, it } from 'vitest';
import { matchesTaskList, orderTaskList } from '../src/domain/task-lists';
import type { Task } from '../src/domain/types';

describe('task list ordering', () => {
  it('keeps Today in its existing order regardless of legacy task times', () => {
    const tasks = [
      { id: 'evening', time: '18:00' },
      { id: 'morning', time: '09:00' },
      { id: 'untimed', time: null },
    ] as Task[];

    orderTaskList(tasks, 'today');

    expect(tasks.map((task) => task.id)).toEqual([
      'evening',
      'morning',
      'untimed',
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
