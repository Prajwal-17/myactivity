import { expect, test, vi } from 'vitest';
import {
  createAccountSession,
  OperationLifetime,
} from '../src/lib/account-session';

test('a secure token read spanning an account switch cannot authorize an old write', async () => {
  let current = true;
  let finish!: (headers: Record<string, string>) => void;
  const session = createAccountSession(
    'A',
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
    () => current,
  );
  const reading = session.headers();
  current = false;
  finish({ Authorization: 'Bearer B' });
  await expect(reading).rejects.toThrow('account changed');
});
test('late system picker and transfer continuations cannot resume a disposed editor', async () => {
  const session = createAccountSession(
    'A',
    async () => ({ Authorization: 'Bearer A' }),
    () => true,
  );
  const scope = new OperationLifetime(session.assertActive);
  const cancel = vi.fn();
  scope.register(cancel);
  scope.cancel();
  expect(cancel).toHaveBeenCalledOnce();
  expect(scope.isActive()).toBe(false);
  expect(() => scope.assertActive()).toThrow('canceled');
  expect(() => scope.register(vi.fn())).toThrow('canceled');
});
test('an account replacement invalidates file operations even while a component is mounted', () => {
  let generation = 1;
  const session = createAccountSession(
    'A',
    async () => ({ Authorization: 'Bearer A' }),
    () => generation === 1,
  );
  const scope = new OperationLifetime(session.assertActive);
  generation = 2;
  expect(scope.isActive()).toBe(false);
});
