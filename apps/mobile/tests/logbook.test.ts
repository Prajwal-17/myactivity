import { expect, test } from 'vitest';
import type { Task } from '@myactivity/shared/domain';
import { logbookSections } from '../src/features/history/logbook-sections';

const task = (
  id: string,
  completedAt: number | null,
  patch: Partial<Task> = {},
): Task => ({
  id,
  title: id,
  notes: '',
  parentId: null,
  projectId: null,
  date: null,
  time: null,
  completedAt,
  done: completedAt !== null,
  createdAt: 1,
  position: 0,
  subtasks: [],
  ...patch,
});

test('Logbook groups completed tasks by workspace day, newest first, including projects and their children', () => {
  const early = Date.parse('2026-12-04T20:00:00Z'); // December 5 in the workspace timezone
  const late = Date.parse('2026-12-05T10:00:00Z');
  const previous = Date.parse('2026-12-04T17:00:00Z');
  const rows = [
    task('old', previous),
    task('open', null),
    task('project', early, {
      projectId: 'archived-project',
      subtasks: [{ id: 'child', title: 'Child', done: true }],
    }),
    task('new', late),
  ];
  const sections = logbookSections(rows);
  expect(
    sections.map(({ date, data }) => [date, data.map(({ id }) => id)]),
  ).toEqual([
    ['2026-12-05', ['new', 'project']],
    ['2026-12-04', ['old']],
  ]);
  expect(sections[0].data[1].subtasks[0].id).toBe('child');
  expect(rows.map(({ id }) => id)).toEqual(['old', 'open', 'project', 'new']);
});
