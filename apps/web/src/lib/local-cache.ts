import type { User } from '@myactivity/shared/domain';
import type { LocalStorage } from '@myactivity/shared/api/local-workspace';

export const accountStorageKey = 'myactivity.account';
export function cachedAccount(): User | null {
  try {
    const value = JSON.parse(localStorage.getItem(accountStorageKey) ?? 'null');
    return typeof value?.id === 'string' && typeof value?.email === 'string'
      ? value
      : null;
  } catch {
    return null;
  }
}
export function rememberAccount(user: User | null) {
  if (user) localStorage.setItem(accountStorageKey, JSON.stringify(user));
  else localStorage.removeItem(accountStorageKey);
}
let database: Promise<IDBDatabase> | undefined;
function openDatabase() {
  return (database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('myactivity', 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore('workspaces');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      database = undefined;
      reject(request.error);
    };
  }));
}
let pageLease: { token: string; previous: string | null } | null = null;
function fallbackLeaseIdentity() {
  if (pageLease) return pageLease;
  const token = crypto.randomUUID();
  let previous: string | null = null;
  const key = 'myactivity.sync-lease-handoff';
  try {
    previous = sessionStorage.getItem(key);
    sessionStorage.removeItem(key);
  } catch {
    // An interrupted lease still expires if storage is unavailable.
  }
  window.addEventListener('pagehide', () => {
    // A normal reload can take over only after the old page retires. A tab
    // copied while the old page is active has no handoff token to claim.
    try {
      sessionStorage.setItem(key, token);
    } catch {
      // Keep the lease until its deadline.
    }
  });
  return (pageLease = { token, previous });
}

export function workspaceStorage(
  userId: string,
  onWrite?: () => void,
): LocalStorage {
  const key = `workspace:${userId}`;

  async function access(mode: IDBTransactionMode, value?: string) {
    const db = await openDatabase();
    return new Promise<string | null>((resolve, reject) => {
      const transaction = db.transaction('workspaces', mode);
      const store = transaction.objectStore('workspaces');
      const request =
        mode === 'readonly' ? store.get(key) : store.put(value, key);
      transaction.oncomplete = () =>
        resolve(typeof request.result === 'string' ? request.result : null);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () =>
        reject(transaction.error ?? new Error('Local save was interrupted.'));
    });
  }
  async function mutateKey<T>(
    recordKey: string,
    action: (raw: string | null) => { value: string; result: T },
  ): Promise<T> {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('workspaces', 'readwrite');
      const store = transaction.objectStore('workspaces');
      const request = store.get(recordKey);
      let result: T;
      request.onsuccess = () => {
        try {
          const change = action(
            typeof request.result === 'string' ? request.result : null,
          );
          result = change.result;
          if (request.result !== change.value)
            store.put(change.value, recordKey);
        } catch (error) {
          reject(error);
          transaction.abort();
        }
      };
      transaction.oncomplete = () => resolve(result);
      transaction.onabort = () =>
        reject(transaction.error ?? new Error('Local save was interrupted.'));
    });
  }
  return {
    mutate: async (action) => {
      const result = navigator.locks
        ? await navigator.locks.request(key + ':write', () =>
            mutateKey(key, action),
          )
        : await mutateKey(key, action);
      onWrite?.();
      return result;
    },
    get: () => access('readonly'),
    set: async (value) => {
      await access('readwrite', value);
    },
    lock: async (action) =>
      navigator.locks
        ? navigator.locks.request(key + ':write', action)
        : action(),
    lead: async (action) => {
      if (navigator.locks)
        await navigator.locks.request(
          key + ':sync',
          { ifAvailable: true },
          async (lock) => {
            if (lock) await action();
          },
        );
      else {
        const { token: tabToken, previous: previousTab } =
          fallbackLeaseIdentity();
        const leaseKey = key + ':sync';
        const token = crypto.randomUUID();
        const lifetime = 90_000;
        const update = (release = false, acquire = false) =>
          mutateKey(leaseKey, (raw) => {
            const lease = raw
              ? (JSON.parse(raw) as {
                  token: string;
                  tab: string;
                  expires: number;
                })
              : null;
            const owns = lease?.token === token;
            const interrupted =
              previousTab !== null && lease?.tab === previousTab;
            if (
              !owns &&
              (!acquire ||
                (lease && lease.expires > Date.now() && !interrupted))
            )
              return { value: raw ?? '', result: false };
            return {
              value: release
                ? ''
                : JSON.stringify({
                    token,
                    tab: tabToken,
                    expires: Date.now() + lifetime,
                  }),
              result: true,
            };
          });
        if (!(await update(false, true))) return;
        const heartbeat = setInterval(() => {
          void update().catch(() => {});
        }, lifetime / 3);
        try {
          await action();
        } finally {
          clearInterval(heartbeat);
          await update(true);
        }
      }
    },
  };
}
