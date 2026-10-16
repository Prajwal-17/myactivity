export type PendingAuth = {
  state: string;
  returnTo: string;
  createdAt: number;
};
export type NativeSession = { token: string; userId: string };
type Storage = {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
};

/** Serialize account changes and grant commits across asynchronous storage reads. */
export function createNativeAuthStore(
  storage: Storage,
  prefix: string,
  now = Date.now,
) {
  let queue: Promise<unknown> = Promise.resolve();
  const mutate = <T>(operation: () => Promise<T>): Promise<T> => {
    const result = queue.then(operation, operation);
    queue = result.catch(() => {});
    return result;
  };
  async function read<T>(suffix: string): Promise<T | null> {
    const raw = await storage.getItemAsync(`${prefix}.${suffix}`);
    try {
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }
  async function pending() {
    const value = await read<PendingAuth>('pending');
    return value &&
      typeof value.state === 'string' &&
      typeof value.returnTo === 'string' &&
      Number.isFinite(value.createdAt) &&
      value.createdAt <= now() &&
      now() - value.createdAt < 10 * 60_000
      ? value
      : null;
  }
  return {
    async session(): Promise<NativeSession | null> {
      await queue;
      const value = await read<NativeSession>('session');
      return value &&
        typeof value.token === 'string' &&
        value.token &&
        typeof value.userId === 'string' &&
        value.userId
        ? value
        : null;
    },
    async pending() {
      await queue;
      return pending();
    },
    begin: (value: PendingAuth) =>
      mutate(() =>
        storage.setItemAsync(`${prefix}.pending`, JSON.stringify(value)),
      ),
    cancel: (state?: string) =>
      mutate(async () => {
        if (!state || (await read<PendingAuth>('pending'))?.state === state)
          await storage.deleteItemAsync(`${prefix}.pending`);
      }),
    commit: (state: string, session: NativeSession) =>
      mutate(async () => {
        if ((await pending())?.state !== state)
          throw new Error('The sign-in attempt changed. Start again.');
        await storage.setItemAsync(
          `${prefix}.session`,
          JSON.stringify(session),
        );
        await storage.deleteItemAsync(`${prefix}.pending`);
      }),
    clear: (token?: string) =>
      mutate(async () => {
        if (token && (await read<NativeSession>('session'))?.token !== token)
          return false;
        await storage.deleteItemAsync(`${prefix}.session`);
        return true;
      }),
  };
}
