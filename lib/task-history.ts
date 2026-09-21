import { descendants, type Task, type TaskPatch } from './tasks';
import type { Mutation, OfflineImage, OfflineState } from './offline';
type View = { tasks: Task[]; images: OfflineImage[] };
type Change<T> = { before?: T; after?: T };
export type UndoEntry = {
  id: string;
  client: string;
  keys: string[];
  tasks: Record<string, Change<Task>>;
  images: Record<string, Change<OfflineImage>>;
};
const fields = [
  'title',
  'notes',
  'week',
  'parentId',
  'assignedDate',
  'position',
  'collapsed',
  'color',
  'attention',
  'isCommitment',
  'dueDate',
  'snoozedUntil',
  'completedDate',
] as const;
const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);
export function recordUndo(
  state: OfflineState,
  action: string,
  client: string,
  key: string,
  before: View,
  after: View,
) {
  const history = (state.history ??= []);
  let entry = history.find((e) => e.id === action && e.client === client);
  if (!entry) {
    entry = { id: action, client, keys: [], tasks: {}, images: {} };
    history.push(entry);
  }
  entry.keys.push(key);
  function collect<T extends { id: string }>(
    old: T[],
    next: T[],
    changes: Record<string, Change<T>>,
  ) {
    for (const id of new Set([
      ...old.map((t) => t.id),
      ...next.map((t) => t.id),
    ])) {
      const before = old.find((t) => t.id === id),
        after = next.find((t) => t.id === id);
      if (same(before, after)) continue;
      changes[id] = {
        before: id in changes ? changes[id].before : before,
        after,
      };
    }
  }
  collect(before.tasks, after.tasks, entry.tasks);
  collect(before.images, after.images, entry.images);
  if (history.length > 40) history.splice(0, history.length - 40);
}
export function applyUndo(
  state: OfflineState,
  entry: UndoEntry,
  view: (state: OfflineState) => View,
) {
  const current = view(state);
  const fail = () => {
    throw new Error(
      'This task changed after that action. Your current changes have been kept.',
    );
  };
  const created = new Set(
    Object.entries(entry.tasks)
      .filter(([, c]) => !c.before && c.after)
      .map(([id]) => id),
  );
  for (const [id, { before, after }] of Object.entries(entry.tasks)) {
    const now = current.tasks.find((t) => t.id === id);
    if (!after && before && now) fail();
    if (after) {
      if (!now) fail();
      for (const field of fields)
        if (
          (!before || !same(before[field], after[field])) &&
          !same(now![field], after[field])
        )
          fail();
      if (
        (!before ||
          Boolean(before.completedAt) !== Boolean(after.completedAt)) &&
        Boolean(now!.completedAt) !== Boolean(after.completedAt)
      )
        fail();
      if (
        !before &&
        descendants(current.tasks, id).some((t) => !created.has(t.id))
      )
        fail();
    }
  }
  // With the sync lock held, fully queued actions can be cancelled without touching the server.
  if (
    entry.keys.every((key) =>
      state.jobs.some((job) => job.key === key && !job.attempted),
    )
  ) {
    state.jobs = state.jobs.filter((job) => !entry.keys.includes(job.key));
  } else {
    const append = (operation: Omit<Mutation, 'key' | 'at'>) =>
      state.jobs.push({
        ...operation,
        key: crypto.randomUUID(),
        at: new Date().toISOString(),
      } as Mutation);
    const patch = (id: string, value: TaskPatch) => {
      if (!Object.keys(value).length) return;
      const task = view(state).tasks.find((t) => t.id === id);
      if (!task) fail();
      append({
        kind: 'patch',
        id,
        patch: value,
        revision: task!.revision,
      } as Mutation);
    };
    for (const task of current.tasks.filter(
      (t) => created.has(t.id) && !created.has(t.parentId || ''),
    ))
      append({
        kind: 'delete',
        id: task.id,
        revision: task.revision,
      } as Mutation);
    const restoring = Object.values(entry.tasks)
      .filter((c) => c.before && !c.after)
      .map((c) => c.before!);
    while (restoring.length) {
      const index = restoring.findIndex(
        (t) =>
          !t.parentId || view(state).tasks.some((p) => p.id === t.parentId),
      );
      if (index < 0)
        throw new Error(
          'Restore the parent task before undoing this deletion.',
        );
      const original = restoring.splice(index, 1)[0];
      append({
        kind: 'create',
        task: {
          ...original,
          revision: 0,
          completedAt: null,
          completedDate: null,
        },
      } as Mutation);
      if (original.completedAt)
        patch(original.id, {
          completed: true,
          completedDate: original.completedDate!,
        });
    }
    // Restore parent moves first; then restore dates/nesting in their descendants.
    const changed = Object.values(entry.tasks).filter(
      (c) => c.before && c.after,
    );
    const depth = (task: Task) => {
      let level = 0,
        parent = task.parentId;
      const seen = new Set<string>();
      while (parent && !seen.has(parent)) {
        seen.add(parent);
        level++;
        parent = entry.tasks[parent]?.before?.parentId ?? null;
      }
      return level;
    };
    changed.sort((a, b) => depth(a.before!) - depth(b.before!));
    for (const { before, after } of changed) {
      const now = view(state).tasks.find((t) => t.id === before!.id)!;
      const value: Record<string, unknown> = {};
      for (const field of fields)
        if (
          !same(before![field], after![field]) &&
          !same(now[field], before![field])
        )
          value[field] = before![field];
      if (Boolean(before!.completedAt) !== Boolean(after!.completedAt)) {
        value.completed = Boolean(before!.completedAt);
        if (before!.completedAt) value.completedDate = before!.completedDate;
      }
      patch(before!.id, value as TaskPatch);
    }
    for (const [id, { before, after }] of Object.entries(entry.images)) {
      const images = view(state).images;
      if (before && !images.some((i) => i.id === id))
        append({ kind: 'image', image: before } as Mutation);
      else if (!before && after && images.some((i) => i.id === id))
        append({ kind: 'removeImage', id, taskId: after.taskId } as Mutation);
    }
  }
  state.history = state.history?.filter((e) => e.id !== entry.id);
  return Object.keys(entry.tasks);
}
