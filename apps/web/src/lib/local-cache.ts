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
export function workspaceStorage(userId: string): LocalStorage & {
  archive: (snapshot: string | null) => Promise<void>;
  lock: NonNullable<LocalStorage['lock']>;
} {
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
  return {
    get: () => access('readonly'),
    set: async (value) => {
      await access('readwrite', value);
    },
    archive: async (snapshot: string | null) => {
      const db = await openDatabase();
      await new Promise<void>((resolve, reject) => {
        const transaction = db.transaction('workspaces', 'readwrite');
        const store = transaction.objectStore('workspaces');
        const request = store.get(key);
        request.onsuccess = () => {
          if (snapshot === null || request.result !== snapshot) return;
          store.add(snapshot, key + ':backup:' + crypto.randomUUID());
          store.delete(key);
        };
        transaction.oncomplete = () => resolve();
        transaction.onabort = () =>
          reject(
            transaction.error ?? new Error('Workspace backup was interrupted.'),
          );
      });
    },
    lock: async (action) =>
      navigator.locks
        ? navigator.locks.request(key + ':write', action)
        : action(),
    lead: async (action) => {
      if (navigator.locks) await navigator.locks.request(key + ':sync', action);
      else await action();
    },
  };
}
