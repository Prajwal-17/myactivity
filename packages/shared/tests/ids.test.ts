import { afterEach, describe, expect, it, vi } from 'vitest';
import { createId } from '../src/domain/ids';

afterEach(() => vi.unstubAllGlobals());

describe('createId', () => {
  it('uses randomUUID when available', () => {
    const randomUUID = vi.fn(() => 'native-id');
    vi.stubGlobal('crypto', { randomUUID });
    expect(createId()).toBe('native-id');
    expect(randomUUID).toHaveBeenCalledOnce();
  });

  it('creates a UUIDv4 from secure random bytes when randomUUID is unavailable', () => {
    vi.stubGlobal('crypto', {
      getRandomValues: (bytes: Uint8Array) => {
        bytes.fill(255);
        return bytes;
      },
    });
    expect(createId()).toBe('ffffffff-ffff-4fff-bfff-ffffffffffff');
  });

  it('does not fall back to predictable random numbers', () => {
    vi.stubGlobal('crypto', undefined);
    expect(() => createId()).toThrow(
      'Secure random number generation is unavailable.',
    );
  });
});
