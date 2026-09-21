import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = await mkdtemp(join(tmpdir(), 'todo-attention-'));
try {
  const outfile = join(dir, 'logic.mjs');
  await build({
    stdin: {
      contents: `export * from './lib/attention'; export * from './lib/offline'; export * from './app/api/_lib/validation';`,
      resolveDir: process.cwd(),
    },
    outfile,
    bundle: true,
    platform: 'node',
    format: 'esm',
  });
  const {
    attentionBucket,
    currentRows,
    materialize,
    validatePatch,
    patchAlreadyApplied,
  } = await import(outfile);
  const now = new Date('2026-09-21T12:00:00');
  const task = {
    id: 'parent',
    title: 'Feature',
    parentId: null,
    week: '2026-09-14',
    attention: 'next',
    assignedDate: null,
    snoozedUntil: null,
    completedAt: null,
    revision: 0,
  };
  assert.equal(
    attentionBucket(task, now),
    'current',
    'old unfinished work stays current',
  );
  assert.equal(attentionBucket({ ...task, attention: 'parked' }, now), 'later');
  const snoozed = {
    ...task,
    snoozedUntil: new Date(now.getTime() + 1000).toISOString(),
  };
  assert.equal(attentionBucket(snoozed, now), 'later');
  assert.equal(
    attentionBucket(snoozed, new Date(now.getTime() + 1000)),
    'current',
    'wake at exact return time',
  );
  assert.equal(
    attentionBucket({ ...snoozed, assignedDate: '2026-09-21' }, now),
    'later',
    'explicit snooze defers a work day',
  );
  assert.equal(
    attentionBucket({ ...snoozed, completedAt: now.toISOString() }, now),
    'settled',
  );
  const parent = { ...task, attention: 'parked' };
  const child = {
    ...task,
    id: 'child',
    parentId: 'parent',
    assignedDate: '2026-09-21',
  };
  assert.deepEqual(
    currentRows([parent, child], now).map((t) => t.id),
    ['child'],
    'dated child surfaces independently',
  );
  assert.deepEqual(
    currentRows([task, child], now).map((t) => t.id),
    ['parent'],
    'active parent keeps children nested',
  );
  const patch = validatePatch({ snoozedUntil: snoozed.snoozedUntil });
  assert.equal(patchAlreadyApplied(snoozed, patch), true);
  assert.throws(() => validatePatch({ snoozedUntil: 'invalid' }));
  const state = {
    tasks: [task, child],
    images: [],
    jobs: [
      { kind: 'patch', id: task.id, patch, at: now.toISOString(), revision: 0 },
    ],
  };
  assert.equal(
    materialize(state).tasks[0].snoozedUntil,
    snoozed.snoozedUntil,
    'offline snooze persists',
  );
  state.jobs = [
    {
      kind: 'patch',
      id: task.id,
      patch: { week: '2026-10-05' },
      at: now.toISOString(),
      revision: 0,
    },
  ];
  assert.equal(
    materialize(state).tasks[1].assignedDate,
    child.assignedDate,
    'moving parent preserves independent child date',
  );
  console.log(
    'Attention checks passed: wake timing, nesting, dates, validation, offline state.',
  );
} finally {
  await rm(dir, { recursive: true, force: true });
}
