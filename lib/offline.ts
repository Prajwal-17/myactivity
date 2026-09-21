import { applyUndo, recordUndo, type UndoEntry } from './task-history';
import { descendants, type Task, type TaskPatch } from './tasks';

export type OfflineImage = {
  id: string;
  taskId: string;
  name: string;
  mime: string;
  size: number;
};
type Operation =
  | { kind: 'create'; task: Task }
  | { kind: 'patch'; id: string; patch: TaskPatch; revision: number }
  | { kind: 'delete'; id: string; revision: number }
  | { kind: 'image'; image: OfflineImage }
  | { kind: 'removeImage'; id: string; taskId: string }
  | { kind: 'focus'; week: string; statement: string };
export type Mutation = Operation & {
  key: string;
  at: string;
  attempted?: boolean;
};
export type OfflineState = {
  history?: UndoEntry[];
  syncError?: string;
  email: string;
  tasks: Task[];
  focus?: Record<string, string>;
  images: OfflineImage[];
  jobs: Mutation[];
  hydrated: boolean;
  error: string;
  conflict?: Task;
  authRequired: boolean;
};
const empty = (): OfflineState => ({
  history: [],
  email: '',
  tasks: [],
  focus: {},
  images: [],
  jobs: [],
  hydrated: false,
  error: '',
  conflict: undefined,
  authRequired: false,
});
const historyClient = typeof window === 'undefined' ? '' : crypto.randomUUID();
// Keep the storage identity across rebrands so unsynced edits survive updates.
const databaseName = 'arc-offline-v2';
let database: Promise<IDBDatabase> | undefined;
function db() {
  return (database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('state');
      request.result.createObjectStore('images');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      database = undefined;
      reject(request.error);
    };
  }));
}
function result<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
function finished(tx: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = tx.onerror = () =>
      reject(tx.error || new Error('Browser storage is unavailable.'));
  });
}
export async function readOffline(): Promise<OfflineState> {
  return (
    (await result(
      (await db()).transaction('state').objectStore('state').get('planner'),
    )) || empty()
  );
}
function announce() {
  if (typeof window !== 'undefined')
    window.dispatchEvent(new Event('arc-storage'));
  if (typeof BroadcastChannel !== 'undefined') {
    const channel = new BroadcastChannel('arc-storage');
    channel.postMessage('changed');
    channel.close();
  }
}
// One transaction commits the snapshot and outbox together; concurrent tabs cannot overwrite each other.
async function change(
  update: (state: OfflineState, images: IDBObjectStore) => void,
) {
  const tx = (await db()).transaction(['state', 'images'], 'readwrite');
  const done = finished(tx),
    store = tx.objectStore('state');
  let updateError: unknown;
  const request = store.get('planner');
  request.onsuccess = () => {
    try {
      const state: OfflineState = request.result || empty();
      update(state, tx.objectStore('images'));
      store.put(state, 'planner');
    } catch (error) {
      updateError = error;
      tx.abort();
    }
  };
  try {
    await done;
  } catch (error) {
    throw updateError || error;
  }
  announce();
}
export async function rememberOwner(email: string) {
  const state = await readOffline();
  if (state.email === email) return;
  if (state.email && state.jobs.length)
    throw new Error(
      'Sync the previous account’s changes before switching accounts.',
    );
  await change((state, images) => {
    if (state.email === email) return;
    if (state.jobs.length)
      throw new Error(
        'Sync the previous account’s changes before switching accounts.',
      );
    Object.assign(state, empty(), { email });
    images.clear();
  });
}
export async function clearOffline() {
  await change((state, images) => {
    if (state.jobs.length)
      throw new Error('Reconnect and sync your changes before signing out.');
    Object.assign(state, empty());
    images.clear();
  });
}
export function materialize(state: OfflineState) {
  const normalize = (task: Task): Task => ({
    ...task,
    attention: task.attention ?? (task.week === 'someday' ? 'parked' : 'next'),
    isCommitment: task.isCommitment ?? false,
    dueDate: task.dueDate ?? null,
    snoozedUntil: task.snoozedUntil ?? null,
  });
  let tasks = state.tasks.map(normalize);
  let images = [...state.images];
  for (const job of state.jobs) {
    if (job.kind === 'create') {
      if (!tasks.some((t) => t.id === job.task.id))
        tasks.push(normalize(job.task));
    }
    if (job.kind === 'patch') {
      const old = tasks.find((t) => t.id === job.id);
      const moving = old && job.patch.week && job.patch.week !== old.week;
      const subtree = new Set(
        moving ? descendants(tasks, job.id).map((t) => t.id) : [],
      );
      tasks = tasks.map((task) => {
        if (task.id !== job.id)
          return subtree.has(task.id)
            ? {
                ...task,
                week: job.patch.week ?? task.week,
                assignedDate: null,
                revision: task.revision + 1,
              }
            : task;
        const { completed, ...patch } = job.patch;
        return {
          ...task,
          ...patch,
          ...(moving
            ? {
                parentId: patch.parentId ?? null,
                assignedDate: patch.assignedDate ?? null,
              }
            : {}),
          ...(completed === undefined
            ? {}
            : {
                completedAt: completed ? job.at : null,
                completedDate: completed ? patch.completedDate! : null,
              }),
          revision: job.revision + 1,
          updatedAt: job.at,
        };
      });
    }
    if (job.kind === 'delete') {
      const ids = new Set(descendants(tasks, job.id).map((t) => t.id));
      tasks = tasks.filter((t) => !ids.has(t.id));
    }
    if (job.kind === 'image') {
      if (!images.some((i) => i.id === job.image.id)) images.push(job.image);
    }
    if (job.kind === 'removeImage')
      images = images.filter((i) => i.id !== job.id);
  }
  return {
    tasks,
    images: images.filter((i) => tasks.some((t) => t.id === i.taskId)),
  };
}
export async function imageBlob(id: string): Promise<Blob | undefined> {
  return result(
    (await db()).transaction('images').objectStore('images').get(id),
  );
}
const json = (value: unknown, status = 200) => Response.json(value, { status });
export async function offlineFetch(
  input: string,
  init: RequestInit = {},
): Promise<Response> {
  const url = new URL(input, 'https://todo.local');
  const parts = url.pathname.split('/').filter(Boolean);
  const isFocus = url.pathname === '/api/focus';
  const id = parts[2],
    imageId = parts[4],
    isImage = parts[3] === 'images';
  const method = init.method || 'GET';
  if (method === 'GET') {
    const state = await readOffline(),
      view = materialize(state);
    if (!state.hydrated && !state.jobs.length) {
      await syncOffline();
      const latest = await readOffline();
      if (!latest.hydrated)
        throw new Error(
          latest.error || 'Open ToDo online once to download your planner.',
        );
      return offlineFetch(input, init);
    }
    if (isFocus) {
      const week = url.searchParams.get('week') || '';
      const pending = state.jobs.findLast(
        (j) => j.kind === 'focus' && j.week === week,
      );
      return json({
        statement:
          pending?.kind === 'focus'
            ? pending.statement
            : (state.focus?.[week] ?? ''),
      });
    }
    return json(
      isImage
        ? { images: view.images.filter((i) => i.taskId === id) }
        : {
            tasks:
              url.searchParams.get('all') === '1'
                ? view.tasks
                : view.tasks.filter(
                    (t) =>
                      t.week === url.searchParams.get('week') ||
                      t.week === 'someday',
                  ),
          },
    );
  }
  let response: unknown;
  await change((state, blobs) => {
    if (!state.email) throw new Error('Sign in before editing your planner.');
    const view = materialize(state);
    let operation: Operation;
    if (isFocus && method === 'PUT') {
      const body = JSON.parse(init.body as string) as {
        week: string;
        statement: string;
      };
      operation = { kind: 'focus', week: body.week, statement: body.statement };
      response = { statement: body.statement };
    } else if (isImage && method === 'POST') {
      if (!view.tasks.some((t) => t.id === id))
        throw new Error('This task no longer exists.');
      if (view.images.filter((i) => i.taskId === id).length >= 12)
        throw new Error('Keep up to 12 images per task.');
      const blob = init.body as Blob;
      if (!(blob instanceof Blob) || blob.size > 5 * 1024 * 1024)
        throw new Error('Choose an image under 5 MB.');
      const image = {
        id: crypto.randomUUID(),
        taskId: id,
        name: url.searchParams.get('name') || 'Image',
        mime: blob.type,
        size: blob.size,
      };
      blobs.put(blob, image.id);
      operation = { kind: 'image', image };
      response = { image };
    } else if (isImage) {
      operation = { kind: 'removeImage', id: imageId, taskId: id };
      response = { deleted: imageId };
    } else if (method === 'POST') {
      const task = JSON.parse(init.body as string) as Task;
      operation = { kind: 'create', task };
    } else if (method === 'PATCH') {
      const { revision, ...patch } = JSON.parse(init.body as string);
      const task = view.tasks.find((t) => t.id === id);
      if (!task) throw new Error('This task no longer exists.');
      operation = {
        kind: 'patch',
        id,
        patch,
        revision: Number.isInteger(revision) ? revision : task.revision,
      };
    } else {
      operation = {
        kind: 'delete',
        id,
        revision: url.searchParams.has('revision')
          ? Number(url.searchParams.get('revision'))
          : (view.tasks.find((t) => t.id === id)?.revision ?? 0),
      };
      response = { deleted: id };
    }
    const key = crypto.randomUUID();
    state.jobs.push({ ...operation, key, at: new Date().toISOString() });
    const action =
      new Headers(init.headers).get('X-ToDo-Action') || crypto.randomUUID();
    if (operation.kind !== 'focus')
      recordUndo(state, action, historyClient, key, view, materialize(state));
    if (!response) {
      const after = materialize(state);
      response = {
        task: after.tasks.find(
          (t) =>
            t.id === (operation.kind === 'create' ? operation.task.id : id),
        ),
        tasks: after.tasks,
      };
    }
  });
  void requestSync().catch(() => {});
  return json(response);
}
async function requestSync() {
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    const registration = await navigator.serviceWorker.getRegistration();
    if (registration && 'sync' in registration) {
      try {
        await (
          registration as ServiceWorkerRegistration & {
            sync: { register(tag: string): Promise<void> };
          }
        ).sync.register('arc-outbox');
      } catch {
        /* Foreground retry remains available. */
      }
    }
  }
  await syncOffline();
}
let syncing: Promise<void> | undefined;
export function syncOffline(): Promise<void> {
  if (typeof navigator !== 'undefined' && !navigator.onLine)
    return Promise.resolve();
  if (syncing) return syncing;
  // Web Locks coordinate tabs, installed windows and the service worker.
  syncing = (async () => {
    await navigator.locks.request('arc-sync', { ifAvailable: true }, (lock) =>
      lock ? synchronize() : Promise.resolve(),
    );
  })().finally(() => {
    syncing = undefined;
  });
  return syncing;
}
async function synchronize() {
  let state = await readOffline();
  if (!state.email || state.conflict || (state.error && !state.authRequired))
    return;
  const owner = state.email;
  try {
    while ((state = await readOffline()).jobs.length) {
      const job = state.jobs[0];
      let path: string, init: RequestInit;
      if (job.kind === 'focus') {
        path = '/api/focus';
        init = {
          method: 'PUT',
          body: JSON.stringify({ week: job.week, statement: job.statement }),
        };
      } else if (job.kind === 'create') {
        path = '/api/tasks';
        init = { method: 'POST', body: JSON.stringify(job.task) };
      } else if (job.kind === 'patch') {
        path = `/api/tasks/${job.id}`;
        init = {
          method: 'PATCH',
          body: JSON.stringify({
            ...job.patch,
            revision: job.revision,
            mutationId: job.key,
          }),
        };
      } else if (job.kind === 'delete') {
        path = `/api/tasks/${job.id}?revision=${job.revision}`;
        init = { method: 'DELETE' };
      } else if (job.kind === 'image') {
        path = `/api/tasks/${job.image.taskId}/images?name=${encodeURIComponent(job.image.name)}&id=${job.image.id}`;
        const blob = await imageBlob(job.image.id);
        if (!blob)
          throw new Error(
            'An image is missing from browser storage. Export your pending edits before clearing storage.',
          );
        init = {
          method: 'POST',
          body: blob,
          headers: { 'Content-Type': blob.type },
        };
      } else {
        path = `/api/tasks/${job.taskId}/images/${job.id}`;
        init = { method: 'DELETE' };
      }
      await change((s) => {
        const queued = s.jobs.find((j) => j.key === job.key);
        if (queued) queued.attempted = true;
      });
      const response = await fetch(path, {
        ...init,
        headers: init.headers || { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(20000),
      });
      if (response.status >= 500 || response.status === 429) {
        await change((s) => {
          s.syncError =
            'Cloud sync is unavailable. Your edits are on this device and will retry automatically.';
        });
        return;
      }
      const data = (await response.json()) as {
        task?: Task;
        tasks?: Task[];
        error?: string;
      };
      if (!response.ok) {
        await change((s) => {
          s.authRequired = response.status === 401;
          s.conflict = response.status === 409 ? data.task : undefined;
          s.error = s.authRequired
            ? 'Sign in again to sync. Your offline edits are safe on this device.'
            : data.error || 'Could not sync this change.';
        });
        return;
      }
      await change((s) => {
        if (s.jobs[0]?.key !== job.key) return;
        const applied = materialize({ ...s, jobs: [job] });
        s.tasks = applied.tasks;
        s.images = applied.images;
        if (job.kind === 'focus') (s.focus ??= {})[job.week] = job.statement;
        for (const task of data.tasks || (data.task ? [data.task] : []))
          s.tasks = [...s.tasks.filter((t) => t.id !== task.id), task];
        s.jobs.shift();
        s.error = '';
        s.syncError = '';
        s.authRequired = false;
      });
    }
    const response = await fetch('/api/tasks?all=1', {
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) {
      if (response.status >= 500 || response.status === 429)
        await change((s) => {
          s.syncError =
            'Cloud sync is unavailable. Your edits are on this device and will retry automatically.';
        });
      if (response.status === 401)
        await change((s) => {
          s.authRequired = true;
          s.error =
            'Sign in again to sync. Your offline edits are safe on this device.';
        });
      return;
    }
    const data = (await response.json()) as {
      tasks: Task[];
      images: OfflineImage[];
      focus?: { week: string; statement: string }[];
    };
    await change((s) => {
      // New local edits may have arrived while downloading. Never replace their base mid-flight.
      if (s.jobs.length || s.email !== owner) return;
      s.tasks = data.tasks;
      s.images = data.images;
      s.focus = Object.fromEntries(
        (data.focus ?? []).map((item) => [item.week, item.statement]),
      );
      s.hydrated = true;
      s.error = '';
      s.syncError = '';
      s.authRequired = false;
    });
    for (const image of data.images) {
      if ((await readOffline()).jobs.length) break;
      if (await imageBlob(image.id)) continue;
      const response = await fetch(
        `/api/tasks/${image.taskId}/images/${image.id}`,
        { signal: AbortSignal.timeout(20000) },
      );
      if (!response.ok) continue;
      const blob = await response.blob();
      await change((s, blobs) => {
        if (s.images.some((i) => i.id === image.id)) blobs.put(blob, image.id);
      });
    }
    await change((s, blobs) => {
      const keep = new Set([
        ...s.images.map((i) => i.id),
        ...(s.history || []).flatMap((e) =>
          Object.values(e.images).flatMap((c) =>
            c.before ? [c.before.id] : [],
          ),
        ),
        ...s.jobs.filter((j) => j.kind === 'image').map((j) => j.image.id),
      ]);
      const cursor = blobs.openCursor();
      cursor.onsuccess = () => {
        const item = cursor.result;
        if (item) {
          if (typeof item.key !== 'string' || !keep.has(item.key))
            item.delete();
          item.continue();
        }
      };
    });
    if ((await readOffline()).jobs.length) await synchronize();
  } catch (error) {
    // Network failures retry on reconnect, focus, periodic foreground checks and Background Sync.
    if (
      !(error instanceof TypeError) &&
      !(
        error instanceof DOMException &&
        ['TimeoutError', 'AbortError'].includes(error.name)
      )
    ) {
      await change((s) => {
        s.error =
          error instanceof Error
            ? error.message
            : 'Could not sync your planner.';
      });
    }
  }
}
export async function retryOffline(keepLocal = false) {
  await change((s) => {
    if (s.conflict && !keepLocal) return;
    const job = s.jobs[0];
    if (s.conflict && job && (job.kind === 'patch' || job.kind === 'delete')) {
      const old = job.revision,
        current = s.conflict;
      // Preserve unrelated remote fields and rebase subsequent local revisions explicitly.
      s.tasks = [...s.tasks.filter((t) => t.id !== current.id), current];
      for (const queued of s.jobs)
        if (
          (queued.kind === 'patch' || queued.kind === 'delete') &&
          queued.id === current.id
        )
          queued.revision += current.revision - old;
    }
    s.conflict = undefined;
    s.error = '';
    s.authRequired = false;
  });
  await syncOffline();
}
export function watchOffline(listener: () => void) {
  const channel = new BroadcastChannel('arc-storage');
  channel.onmessage = listener;
  window.addEventListener('arc-storage', listener);
  return () => {
    channel.close();
    window.removeEventListener('arc-storage', listener);
  };
}

export async function undoOffline(action?: string) {
  let undone = false;
  await navigator.locks.request('arc-sync', async () => {
    const snapshot = await readOffline();
    const entry = snapshot.history?.findLast(
      (e) => e.client === historyClient && (!action || e.id === action),
    );
    if (!entry) return;
    const pending = entry.keys.every((key) =>
      snapshot.jobs.some((j) => j.key === key && !j.attempted),
    );
    if (!pending)
      for (const { before } of Object.values(entry.images)) {
        if (
          before &&
          !materialize(snapshot).images.some((i) => i.id === before.id) &&
          !(await imageBlob(before.id))
        )
          throw new Error(
            'This image was not downloaded before deletion, so it cannot be restored offline.',
          );
      }
    await change((state) => {
      const latest = state.history?.findLast(
        (e) => e.client === historyClient && (!action || e.id === action),
      );
      if (!latest || latest.id !== entry.id)
        throw new Error('Another action is still finishing. Try undo again.');
      applyUndo(state, latest, materialize);
      undone = true;
    });
  });
  if (undone) void requestSync().catch(() => {});
  return undone;
}
