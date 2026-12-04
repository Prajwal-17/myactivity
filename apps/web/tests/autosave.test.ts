import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAutosave } from '../src/lib/autosave';

afterEach(() => vi.useRealTimers());

describe('autosave', () => {
  it('batches typing and saves during continuous input', async () => {
    vi.useFakeTimers();
    const write = vi.fn(async (_value: string) => true);
    const autosave = createAutosave(write);

    for (let index = 0; index < 10; index++) {
      autosave.update(`Edit ${index}`);
      await vi.advanceTimersByTimeAsync(200);
    }
    expect(write).toHaveBeenCalledExactlyOnceWith('Edit 9');

    autosave.update('Final edit');
    await vi.advanceTimersByTimeAsync(400);
    expect(write).toHaveBeenLastCalledWith('Final edit');
  });

  it('flushes the latest input even if a previous write is in flight', async () => {
    const firstWrite = Promise.withResolvers<boolean>();
    const write = vi.fn(async (_value: string) => true);
    write.mockReturnValueOnce(firstWrite.promise);
    const autosave = createAutosave(write);
    autosave.update('First');
    void autosave.flush();
    await Promise.resolve();
    autosave.update('Second');
    autosave.update('Final');

    const saved = autosave.flush();
    firstWrite.resolve(true);
    expect(await saved).toBe(true);
    expect(write.mock.calls).toEqual([['First'], ['Final']]);
  });

  it('retains a failed write for Retry and discards an explicitly deleted draft', async () => {
    const write = vi.fn(async (_value: string) => true);
    write.mockResolvedValueOnce(false);
    const autosave = createAutosave(write);
    autosave.update('Keep this');
    expect(await autosave.flush()).toBe(false);
    expect(await autosave.flush()).toBe(true);
    expect(write.mock.calls).toEqual([['Keep this'], ['Keep this']]);

    autosave.update('Delete this');
    await autosave.discard();
    await autosave.flush();
    expect(write).toHaveBeenCalledTimes(2);
  });
});
