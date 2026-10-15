import { afterEach, expect, it, vi } from 'vitest';
import { sessionDeadline } from '../src/lib/session-deadline';

afterEach(() => vi.useRealTimers());
it('leaves session checking when credential or network restoration stalls and cancels its requests', async () => {
  vi.useFakeTimers();
  let signal: AbortSignal | undefined;
  let finish: (value: string) => void = () => {};
  const restoration = sessionDeadline((value) => {
    signal = value;
    return new Promise<string>((resolve) => {
      finish = resolve;
    });
  });
  const rejected = expect(restoration).rejects.toThrow('Check your connection');
  await vi.advanceTimersByTimeAsync(15_000);
  await rejected;
  expect(signal?.aborted).toBe(true);
  finish('late session');
  await expect(restoration).rejects.toThrow('Check your connection');
  expect(vi.getTimerCount()).toBe(0);
});
it('returns a restored session and removes the deadline', async () => {
  vi.useFakeTimers();
  await expect(
    sessionDeadline(async () => ({ id: 'account' })),
  ).resolves.toEqual({ id: 'account' });
  expect(vi.getTimerCount()).toBe(0);
});
