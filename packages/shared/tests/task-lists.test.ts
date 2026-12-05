import { describe, expect, it } from 'vitest';
import {
  matchesTaskList,
  moveToUndatedList,
  orderTaskList,
  undatedTaskLists,
} from '../src/domain/task-lists';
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

it('keeps Inbox, Anytime, Someday, and undated project tasks separate', () => {
  const today = '2026-12-03';
  const tomorrow = '2026-12-04';
  const task = { projectId: null, date: null, done: false } as Task;
  const lists = (task: Task) =>
    undatedTaskLists.filter((view) =>
      matchesTaskList(task, view, today, tomorrow),
    );
  expect(lists(task)).toEqual(['inbox']);
  const projectTask = { ...task, projectId: 'project' };
  expect(lists(projectTask)).toEqual([]);
  expect(lists({ ...projectTask, undatedList: 'anytime' })).toEqual([]);
  expect(lists({ ...projectTask, undatedList: 'someday' })).toEqual([]);
  expect(matchesTaskList(projectTask, 'all', today, tomorrow)).toBe(true);
  for (const list of undatedTaskLists) {
    const moved = { ...projectTask, ...moveToUndatedList(list) };
    expect(moved.projectId).toBeNull();
    expect(lists(moved)).toEqual([list]);
    expect(lists({ ...moved, date: today })).toEqual([]);
    expect(lists({ ...moved, done: true })).toEqual([]);
    expect(
      matchesTaskList({ ...moved, date: today }, 'today', today, tomorrow),
    ).toBe(true);
    expect(
      matchesTaskList(
        { ...moved, date: tomorrow },
        'upcoming',
        today,
        tomorrow,
      ),
    ).toBe(true);
  }
});

it('keeps completed scheduled tasks in All tasks and Logbook', () => {
  const today = '2026-12-03';
  const tomorrow = '2026-12-04';
  for (const date of ['2026-12-02', today, tomorrow]) {
    const task = { date, done: true, completedAt: Date.parse(today) } as Task;
    expect(matchesTaskList(task, 'today', today, tomorrow)).toBe(false);
    expect(matchesTaskList(task, 'upcoming', today, tomorrow)).toBe(false);
    expect(matchesTaskList(task, 'all', today, tomorrow)).toBe(true);
    expect(matchesTaskList(task, 'logbook', today, tomorrow)).toBe(true);
  }
});
