import { describe, expect, it } from 'vitest';
import {
  enqueuePlanningWrite,
  resetPlanningWrites,
  usePlanningWrites,
} from '../src/features/planning/pending-writes';

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((finish) => {
    resolve = finish;
  });
  return { promise, resolve };
}
describe('planning write lifecycle', () => {
  it('orders related writes while independent resources remain usable after failure', async () => {
    resetPlanningWrites('alice');
    const gate = deferred(),
      calls: string[] = [];
    const first = enqueuePlanningWrite('alice', 'one', async () => {
      calls.push('first');
      await gate.promise;
      throw new Error('failed');
    });
    const rejected = first.catch(() => {});
    const second = enqueuePlanningWrite('alice', 'one', async () => {
      calls.push('second');
      return 'saved';
    });
    const independent = enqueuePlanningWrite('alice', 'two', async () => {
      calls.push('independent');
    });
    await independent;
    expect(calls).toEqual(['first', 'independent']);
    expect(usePlanningWrites.getState().count).toBe(2);
    gate.resolve();
    await rejected;
    expect(await second).toBe('saved');
    expect(calls).toEqual(['first', 'independent', 'second']);
    expect(usePlanningWrites.getState().count).toBe(0);
  });
  it('clears owner-scoped pending state and prevents old queued drafts running for a new account', async () => {
    resetPlanningWrites('alice');
    const oldGate = deferred(),
      newGate = deferred(),
      started = deferred();
    const running = enqueuePlanningWrite('alice', 'same', async () => {
      started.resolve();
      return oldGate.promise;
    });
    let leaked = false;
    const queued = enqueuePlanningWrite('alice', 'same', async () => {
      leaked = true;
    }).catch(() => {});
    await started.promise;
    resetPlanningWrites('bob');
    const next = enqueuePlanningWrite(
      'bob',
      'same',
      async () => newGate.promise,
    );
    oldGate.resolve();
    await running;
    await queued;
    expect(leaked).toBe(false);
    expect(usePlanningWrites.getState().owner).toBe('bob');
    expect(usePlanningWrites.getState().count).toBe(1);
    newGate.resolve();
    await next;
    expect(usePlanningWrites.getState().count).toBe(0);
    resetPlanningWrites(null);
  });
});
