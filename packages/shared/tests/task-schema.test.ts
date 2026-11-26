import { expect, test } from 'vitest';
import {
  normalizeSchedule,
  taskPatchSchema,
  taskResourceSchema,
  taskWriteSchema,
} from '../src/domain/index';
import { writingEntrySchema } from '../src/domain/writing';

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

// Regression (user report): a workspace load failed with Zod invalid_format
// datetime on ['createdAt']/['updatedAt'] because persisted rows held older
// ISO forms — SQLite-style space-separated UTC and explicit offsets — while
// the read schema demanded the canonical `…Z` only. Historical rows must
// normalize at the API boundary instead of breaking the workspace; writes
// stay canonical.
test('resource reads normalize compatible timestamp forms and keep rejecting the rest', () => {
  const row = (overrides: Record<string, unknown>) =>
    taskResourceSchema.parse({
      ...base,
      createdAt: '2026-11-26T04:00:00.000Z',
      updatedAt: '2026-11-26T04:00:00.000Z',
      ...overrides,
    });
  // Canonical values pass through unchanged.
  expect(row({}).createdAt).toBe('2026-11-26T04:00:00.000Z');
  expect(
    row({ createdAt: '2026-11-26', updatedAt: '2026-11-27' }),
  ).toMatchObject({
    createdAt: '2026-11-26T00:00:00.000Z',
    updatedAt: '2026-11-27T00:00:00.000Z',
  });
  // SQLite/D1 space-separated UTC text.
  expect(row({ createdAt: '2026-11-26 04:00:00' }).createdAt).toBe(
    '2026-11-26T04:00:00.000Z',
  );
  // Explicit UTC offset.
  expect(row({ updatedAt: '2026-11-26T04:00:00+00:00' }).updatedAt).toBe(
    '2026-11-26T04:00:00.000Z',
  );
  // A real offset carries its instant across (14:30 at +05:30 is 09:00 UTC).
  expect(row({ createdAt: '2026-11-26T14:30:00+05:30' }).createdAt).toBe(
    '2026-11-26T09:00:00.000Z',
  );
  expect(row({ updatedAt: '2026-11-26T02:15:00.5-05:30' }).updatedAt).toBe(
    '2026-11-26T07:45:00.500Z',
  );
  // A non-Z completedAt reads as a normalized instant.
  expect(row({ completedAt: '2026-11-26 04:00:00' }).completedAt).toBe(
    '2026-11-26T04:00:00.000Z',
  );
  // Everything the canonical schema rejects stays rejected, with a masked
  // shape so an unexpected form stays diagnosable without exposing data.
  for (const value of [
    '2026-11-26T14:30Z',
    '2026-11-26T14:30:00z',
    '2026-02-30',
    '9999-99-99',
    'not-a-date',
    '2026-11-26T14:30:00.123456789012345Z ',
  ])
    expect(
      taskResourceSchema.safeParse({ ...base, createdAt: value }).success,
    ).toBe(false);
  const rejected = taskResourceSchema.safeParse({
    ...base,
    createdAt: '2026-11-26T14:30Z',
  });
  expect(rejected.success).toBe(false);
  if (!rejected.success) {
    const issue = rejected.error.issues.find(
      (candidate) => candidate.path[0] === 'createdAt',
    );
    expect(issue?.message).toBe(
      'Invalid ISO datetime (received 9999-99-99T99:99Z)',
    );
    expect(issue?.message).not.toContain('2026');
  }
  // The write schema keeps demanding the canonical form.
  expect(
    taskWriteSchema.safeParse({ ...base, completedAt: '2026-11-26 04:00:00' })
      .success,
  ).toBe(false);
  // Writing entries normalize the same way at their read boundary.
  expect(
    writingEntrySchema.parse({
      id: 'entry-1',
      content: 'Idea',
      createdAt: '2026-11-26T14:30:00+05:30',
      updatedAt: '2026-11-26 09:00:00',
    }).createdAt,
  ).toBe('2026-11-26T09:00:00.000Z');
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
