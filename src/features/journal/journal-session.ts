type Draft = { value: unknown; dirty: boolean };
let owner: string | null = null;
let generation = 0;
let pending = 0;
const drafts = new Map<string, Draft>();
const operations = new Map<string, string>();
const queues = new Map<string, Promise<unknown>>();
const saves = new Set<Promise<unknown>>();
const controllers = new Set<AbortController>();
const listeners = new Set<() => void>();
let snapshot = { pending: 0, dirty: 0 };
const publish = () => {
  snapshot = {
    pending,
    dirty: [...drafts.values()].filter((draft) => draft.dirty).length,
  };
  listeners.forEach((listener) => listener());
};
export const journalSubscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
export const journalSnapshot = () => snapshot;
export const journalServerSnapshot = () => ({ pending: 0, dirty: 0 });

export function setJournalOwner(next: string | null) {
  if (owner === next) return;
  owner = next;
  generation++;
  controllers.forEach((controller) => controller.abort());
  controllers.clear();
  queues.clear();
  saves.clear();
  drafts.clear();
  operations.clear();
  pending = 0;
  publish();
}
export const journalOwner = () => owner;
export function journalDraft<T>(key: string, initial: T): T {
  return (drafts.get(key)?.value as T | undefined) ?? initial;
}
export function setJournalDraft(key: string, value: unknown, dirty: boolean) {
  if (!owner || !key.startsWith(owner + ':')) return;
  drafts.set(key, { value, dirty });
  publish();
}
export function clearJournalDraft(key: string) {
  drafts.delete(key);
  publish();
}
export function journalDirtyKeys() {
  return [...drafts.entries()]
    .filter(([, draft]) => draft.dirty)
    .map(([key]) => key);
}
export async function waitJournalSaves() {
  while (saves.size) await Promise.allSettled(saves);
}

export async function queueJournalSave<T>(
  actor: string,
  resource: string,
  payload: unknown,
  action: (operationId: string, signal: AbortSignal) => Promise<T>,
): Promise<T> {
  if (actor !== owner)
    throw new Error('The account changed. Reopen this editor.');
  const token = generation;
  const requestKey = resource + ':' + JSON.stringify(payload);
  const operationId = operations.get(requestKey) ?? crypto.randomUUID();
  operations.set(requestKey, operationId);
  const previous = queues.get(resource) ?? Promise.resolve();
  pending++;
  publish();
  const promise = previous
    .catch(() => {})
    .then(async () => {
      if (actor !== owner || token !== generation)
        throw new Error('The account changed. Reopen this editor.');
      const controller = new AbortController();
      controllers.add(controller);
      try {
        const value = await action(operationId, controller.signal);
        if (actor !== owner || token !== generation)
          throw new Error('The account changed. Reopen this editor.');
        operations.delete(requestKey);
        return value;
      } finally {
        controllers.delete(controller);
      }
    });
  queues.set(resource, promise);
  saves.add(promise);
  try {
    return await promise;
  } finally {
    saves.delete(promise);
    if (token === generation) {
      if (queues.get(resource) === promise) queues.delete(resource);
      pending--;
      publish();
    }
  }
}
