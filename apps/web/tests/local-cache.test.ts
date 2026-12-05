import { afterEach, expect, test, vi } from 'vitest';
import {
  accountStorageKey,
  cachedAccount,
  rememberAccount,
} from '../src/lib/local-cache';

afterEach(() => vi.unstubAllGlobals());

test('cached accounts contain only identity fields, even with an extended session payload', () => {
  const values = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  });
  const account = { id: 'account-one', email: 'planner@example.test' };
  const session = { ...account, token: 'fixture-session-token' };

  values.set(accountStorageKey, JSON.stringify(session));
  expect(cachedAccount()).toEqual(account);

  rememberAccount(session);
  expect(JSON.parse(values.get(accountStorageKey)!)).toEqual(account);
});
