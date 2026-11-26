import { expect, test } from 'vitest';
import {
  normalizeSchedule,
  taskPatchSchema,
  taskResourceSchema,
  taskWriteSchema,
} from '../src/domain/index';

const base = {
  id: 'task-1',
  title: 'Gym',
  notes: '',
  projectId: null,
  parentId: null,
  date: '2026-11-26',
  time: '09:30',
  end_time: '10:15',
  completedAt: null,
  position: 0,
};

test('a valid span with date and time parses', () => {
  expect(taskWriteSchema.safeParse(base).success).toBe(true);
});

test('an end time requires both date and time', () => {
  const withoutTime = taskWriteSchema.safeParse({ ...base, time: null });
  expect(withoutTime.success).toBe(false);
  if (!withoutTime.success)
    expect(withoutTime.error.issues[0].path).toEqual(['end_time']);
  const withoutDate = taskWriteSchema.safeParse({
    ...base,
    date: null,
    time: '09:30',
  });
  expect(withoutDate.success).toBe(false);
});

test('an end time must follow the start time', () => {
  const atStart = taskWriteSchema.safeParse({ ...base, end_time: '09:30' });
  expect(atStart.success).toBe(false);
  const before = taskWriteSchema.safeParse({ ...base, end_time: '09:00' });
  expect(before.success).toBe(false);
});

test('the write schema stays strict about unknown keys', () => {
  expect(taskWriteSchema.safeParse({ ...base, repeat: 'weekly' }).success).toBe(
    false,
  );
});

test('end times must look like HH:MM', () => {
  expect(taskWriteSchema.safeParse({ ...base, end_time: '9:70' }).success).toBe(
    false,
  );
});

test('the resource read schema drops unknown keys instead of rejecting', () => {
  const parsed = taskResourceSchema.parse({
    ...base,
    createdAt: '2026-11-26T04:00:00.000Z',
    updatedAt: '2026-11-26T04:00:00.000Z',
    repeat: 'weekly',
  });
  expect(parsed).toEqual({
    ...base,
    createdAt: '2026-11-26T04:00:00.000Z',
    updatedAt: '2026-11-26T04:00:00.000Z',
  });
  expect('repeat' in parsed).toBe(false);
});

test('the resource read schema tolerates a missing end time', () => {
  const { end_time: _dropped, ...oldRow } = base;
  const parsed = taskResourceSchema.parse({
    ...oldRow,
    createdAt: '2026-11-26T04:00:00.000Z',
    updatedAt: '2026-11-26T04:00:00.000Z',
  });
  expect(parsed.end_time).toBeUndefined();
});

test('patches accept partial schedule updates', () => {
  expect(taskPatchSchema.safeParse({ time: '10:00' }).success).toBe(true);
  expect(taskPatchSchema.safeParse({ end_time: '11:00' }).success).toBe(true);
  expect(taskPatchSchema.safeParse({ unknown: true }).success).toBe(false);
});

test('normalizeSchedule keeps the pairing invariants', () => {
  expect(
    normalizeSchedule({ date: '2026-11-26', time: '09:30', end_time: '10:15' }),
  ).toEqual({ date: '2026-11-26', time: '09:30', end_time: '10:15' });
  expect(
    normalizeSchedule({ date: '2026-11-26', time: null, end_time: '10:15' }),
  ).toEqual({ date: '2026-11-26', time: null, end_time: null });
  expect(
    normalizeSchedule({ date: null, time: '09:30', end_time: '10:15' }),
  ).toEqual({ date: null, time: null, end_time: null });
  expect(normalizeSchedule({ date: '2026-11-26', time: '09:30' })).toEqual({
    date: '2026-11-26',
    time: '09:30',
    end_time: null,
  });
});
