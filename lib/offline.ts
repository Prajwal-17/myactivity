import { applyCommand, checkExpected, prepareOperation } from './core/engine';
import {
  emptySnapshot,
  type Change,
  type Command,
  type Operation,
  type Snapshot,
  type TaskImage,
} from './core/types';
export const STORAGE_NAME = 'todo-v2';
export type ImageJob = { id: string; blob: Blob; mime: string };
export type LocalState = {
  server: Snapshot;
  operations: Operation[];
  uploads: ImageJob[];
  email: string;
  error: string;
  authRequired: boolean;
  conflict: Snapshot | null;
};
const empty = (): LocalState => ({
  server: emptySnapshot(),
  operations: [],
  uploads: [],
  email: '',
  error: '',
  authRequired: false,
  conflict: null,
});
let dbPromise: Promise<IDBDatabase> | undefined;
const listeners = new Set<() => void>();
let channel: BroadcastChannel | undefined;
function database() {
  if (!dbPromise)
    dbPromise = new Promise((resolve, reject) => {
      const r = indexedDB.open(STORAGE_NAME, 1);
      r.onupgradeneeded = () => {
        r.result.createObjectStore('state');
        r.result.createObjectStore('blobs');
      };
      r.onerror = () => {
        dbPromise = undefined;
        reject(r.error);
      };
      r.onsuccess = () => {
        r.result.onversionchange = () => {
          r.result.close();
          dbPromise = undefined;
        };
        resolve(r.result);
      };
    });
  return dbPromise;
}
const requestValue = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
function broadcast() {
  listeners.forEach((fn) => fn());
  channel?.postMessage('changed');
}
export function watchOffline(fn: () => void) {
  if (!channel && typeof BroadcastChannel !== 'undefined') {
    channel = new BroadcastChannel('todo-v2');
    channel.onmessage = () => listeners.forEach((fn) => fn());
  }
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
export async function readOffline(): Promise<LocalState> {
  const db = await database();
  return (
    ((await requestValue(
      db.transaction('state').objectStore('state').get('owner'),
    )) as LocalState | undefined) ?? empty()
  );
}
async function editState<T>(edit: (s: LocalState) => T): Promise<T> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('state', 'readwrite'),
      store = tx.objectStore('state');
    let result: T;
    const read = store.get('owner');
    read.onsuccess = () => {
      try {
        const state: LocalState = read.result ?? empty();
        result = edit(state);
        store.put(state, 'owner');
      } catch (e) {
        tx.abort();
        reject(e);
      }
    };
    tx.oncomplete = () => {
      broadcast();
      resolve(result);
    };
    tx.onerror = () => reject(tx.error);
    tx.onabort = () =>
      reject(tx.error ?? new Error('Local storage could not save the change.'));
  });
}
export function materialize(state: LocalState) {
  let snapshot = state.server;
  for (const op of state.operations)
    snapshot = applyCommand(snapshot, op.command, op.at, op.id).snapshot;
  return snapshot;
}
export async function enqueue(command: Command): Promise<Change[]> {
  const inverse = await editState((s) => {
    const prepared = prepareOperation(materialize(s), command);
    s.operations.push(prepared.operation);
    s.error = s.conflict ? s.error : '';
    return prepared.inverse;
  });
  void syncOffline();
  return inverse;
}
export async function rememberOwner(email: string) {
  await editState((s) => {
    if (s.email && s.email !== email)
      throw new Error('Sign out before switching accounts.');
    s.email = email;
  });
}
export async function storeBlob(id: string, blob: Blob) {
  const db = await database();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('blobs', 'readwrite');
    tx.objectStore('blobs').put(blob, id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
export async function readBlob(id: string): Promise<Blob | undefined> {
  const db = await database();
  return requestValue(db.transaction('blobs').objectStore('blobs').get(id));
}
export async function queueUpload(id: string, blob: Blob) {
  await storeBlob(id, blob);
  await editState((s) => {
    s.uploads.push({ id, blob, mime: blob.type });
  });
  void syncOffline();
}
export async function imageBlob(id: string, objectKey?: string) {
  const cached =
    (await readBlob(id)) ??
    (objectKey?.startsWith('v2/')
      ? await readBlob(objectKey.slice(3))
      : undefined);
  if (cached) return cached;
  const response = await fetch(`/api/v2/images/${encodeURIComponent(id)}`, {
    cache: 'no-store',
  });
  if (!response.ok)
    throw new Error('Image is unavailable. Reconnect to download it.');
  const blob = await response.blob();
  await storeBlob(id, blob);
  return blob;
}
let syncing: Promise<void> | undefined;
let syncRequested = false;
export function syncOffline(): Promise<void> {
  if (syncing) {
    syncRequested = true;
    return syncing;
  }
  const run = async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    try {
      let state = await readOffline();
      if (!state.email || state.conflict) return;
      while (state.operations.length) {
        const op = state.operations[0];
        const response = await fetch('/api/v2/mutations', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-ToDo-Version': '2',
          },
          body: JSON.stringify(op),
        });
        if (response.status === 401) {
          await editState((s) => {
            s.authRequired = true;
            s.error = 'Sign in again. Your changes are saved on this device.';
          });
          return;
        }
        const payload = (await response.json()) as {
          snapshot?: Snapshot;
          error?: string;
        };
        if (response.status === 409 && payload.snapshot) {
          await editState((s) => {
            s.conflict = payload.snapshot!;
            s.error =
              'This item changed on another device. Choose which version to keep.';
          });
          return;
        }
        if (!response.ok)
          throw new Error(
            payload.error || 'Could not synchronize. Retry when connected.',
          );
        await editState((s) => {
          s.server = payload.snapshot!;
          s.operations = s.operations.filter((v) => v.id !== op.id);
          s.error = '';
          s.authRequired = false;
        });
        state = await readOffline();
      }
      for (const upload of state.uploads) {
        if (!state.server.images.some((i) => i.id === upload.id)) {
          // A use-server conflict resolution may discard unsent metadata. Keep
          // the local blob but remove its now-orphaned network job.
          await editState((s) => {
            s.uploads = s.uploads.filter((u) => u.id !== upload.id);
          });
          continue;
        }
        const response = await fetch(
          `/api/v2/images/${encodeURIComponent(upload.id)}`,
          {
            method: 'PUT',
            headers: { 'Content-Type': upload.mime },
            body: upload.blob,
          },
        );
        if (response.status === 401) {
          await editState((s) => {
            s.authRequired = true;
            s.error = 'Sign in to finish image uploads.';
          });
          return;
        }
        if (!response.ok)
          throw new Error(
            'Image upload interrupted. It is saved here; retry to finish.',
          );
        await editState((s) => {
          s.uploads = s.uploads.filter((u) => u.id !== upload.id);
        });
      }
      const response = await fetch('/api/v2/sync', { cache: 'no-store' });
      if (response.status === 401) {
        await editState((s) => {
          s.authRequired = true;
          s.error = 'Sign in again to synchronize.';
        });
        return;
      }
      if (!response.ok) throw new Error('Could not refresh your tasks.');
      const snapshot: Snapshot = await response.json();
      if (snapshot.version !== 2)
        throw new Error('Update the app before synchronizing.');
      await editState((s) => {
        // Local writes may have arrived while the GET was in flight. Never discard
        // or replay them over a changed server entity without explicit resolution.
        let preview = snapshot;
        for (const op of s.operations) {
          const result = applyCommand(preview, op.command, op.at, op.id);
          if (!checkExpected(op, result.changes)) {
            s.conflict = snapshot;
            s.error = 'Changes from another device need review.';
            return;
          }
          preview = result.snapshot;
        }
        s.server = snapshot;
        s.authRequired = false;
        s.error = '';
      });
    } catch (e) {
      await editState((s) => {
        s.error =
          e instanceof Error
            ? e.message
            : 'Connection interrupted. Your changes remain queued.';
      });
    }
  };
  const locked = async () => {
    if (typeof navigator !== 'undefined' && navigator.locks)
      await navigator.locks.request('todo-v2-sync', async () => {
        await run();
      });
    else await run();
  };
  const drain = async () => {
    do {
      syncRequested = false;
      await locked();
    } while (
      syncRequested &&
      (typeof navigator === 'undefined' || navigator.onLine)
    );
  };
  const pending = drain().finally(() => {
    syncing = undefined;
  });
  syncing = pending;
  return pending;
}
export async function resolveConflict(keepLocal: boolean) {
  await editState((s) => {
    if (!s.conflict) return;
    const queued = s.operations;
    let snapshot = s.conflict;
    const operations: Operation[] = [];
    if (keepLocal)
      for (const op of queued) {
        const result = prepareOperation(snapshot, op.command);
        operations.push(result.operation);
        snapshot = result.snapshot;
      }
    s.server = s.conflict;
    s.operations = operations;
    s.conflict = null;
    s.error = '';
  });
  void syncOffline();
}
export async function clearOffline() {
  const s = await readOffline();
  if (s.operations.length || s.uploads.length)
    throw new Error('Synchronize pending changes before signing out.');
  const db = await database();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(['state', 'blobs'], 'readwrite');
    tx.objectStore('state').clear();
    tx.objectStore('blobs').clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  broadcast();
}

// Metadata, binary data and the upload job commit in one IDB transaction.
// Closing the tab immediately after selecting a photo cannot orphan its queue.
export async function enqueueImage(image: TaskImage, blob: Blob) {
  const db = await database();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(['state', 'blobs'], 'readwrite'),
      store = tx.objectStore('state');
    const read = store.get('owner');
    read.onsuccess = () => {
      try {
        const s: LocalState = read.result ?? empty();
        const prepared = prepareOperation(materialize(s), {
          type: 'image.put',
          image,
        });
        s.operations.push(prepared.operation);
        s.uploads.push({ id: image.id, blob, mime: blob.type });
        tx.objectStore('blobs').put(blob, image.id);
        store.put(s, 'owner');
      } catch (error) {
        tx.abort();
        reject(error);
      }
    };
    tx.oncomplete = () => {
      broadcast();
      resolve();
    };
    tx.onerror = () => reject(tx.error);
    tx.onabort = () =>
      reject(tx.error ?? new Error('Image could not be saved locally.'));
  });
  void syncOffline();
}
