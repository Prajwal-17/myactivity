import {
  noteFields,
  noteSchema,
  type Note,
  type NoteMutation,
} from '../domain/notes';
import { ApiError } from './index';
import type { User, WeeklyNote, Workspace } from '../domain/index';
import {
  applyWorkspaceChange,
  deltaWorkspaceChange,
  normalizeOrder,
  reuseWorkspace,
  workspaceChange,
  type WorkspaceChange,
} from '../domain/workspace-sync';
import { nestTasks } from '../domain/task-resources';
import { persistWorkspaceChange } from './persistence';
import { parseLocalSnapshot } from './local-snapshot';
import type { ApiClient } from './index';

export type LocalStorage = {
  get: () => Promise<string | null>;
  set: (value: string) => Promise<void>;
  lock?: <T>(action: () => Promise<T>) => Promise<T>;
  mutate?: <T>(
    action: (raw: string | null) => { value: string; result: T },
  ) => Promise<T>;
  lead?: (action: () => Promise<void>) => Promise<void>;
};
type NoteWrite = {
  id: string;
  kind: 'note';
  draft: Note;
  mutation: NoteMutation;
};
type Write =
  | NoteWrite
  | { id: string; kind: 'workspace'; change: WorkspaceChange }
  | {
      id: string;
      kind: 'task-delete';
      change: WorkspaceChange;
      notBefore: number;
      title: string;
    }
  | {
      id: string;
      kind: 'week';
      week: string;
      patch: Partial<Pick<WeeklyNote, 'plan' | 'review'>>;
    };
export type SyncFailure = { id: string; message: string; write: Write };
type Snapshot = {
  version: 3 | 4;
  account: string;
  ready: boolean;
  /** Highest applied server change-log sequence; `null` until the first full
   *  sync, after which reads fetch only the delta. */
  cursor: number | null;
  confirmed: Workspace;
  hasAttachments: Record<string, boolean>;
  notes?: Note[];
  weeks: Record<string, WeeklyNote>;
  queue: Write[];
  failures: SyncFailure[];
};
const isWorkspaceWrite = (
  item: Write,
): item is Extract<Write, { change: WorkspaceChange }> =>
  item.kind === 'workspace' || item.kind === 'task-delete';
function projectedNotes(snapshot: Snapshot) {
  const notes = new Map(snapshot.notes?.map((note) => [note.id, note]));
  for (const write of snapshot.queue) {
    if (write.kind !== 'note') continue;
    if (write.mutation.method === 'DELETE') notes.delete(write.draft.id);
    else notes.set(write.draft.id, write.draft);
  }
  return [...notes.values()];
}

function updateNotes(
  notes: Note[],
  updates: Note[],
  deletedIds: string[] = [],
) {
  const byId = new Map(notes.map((note) => [note.id, note]));
  for (const id of deletedIds) byId.delete(id);
  for (const note of updates) {
    if ((byId.get(note.id)?.revision ?? 0) <= note.revision)
      byId.set(note.id, note);
  }
  return [...byId.values()];
}

const empty = (account: string): Snapshot => ({
  version: 3,
  account,
  ready: false,
  cursor: null,
  confirmed: { tasks: [], projects: [] },
  hasAttachments: {},
  weeks: {},
  queue: [],
  failures: [],
});
const message = (error: unknown) =>
  error instanceof Error ? error.message : 'Could not sync. Please retry.';
export const statusOf = (error: unknown) =>
  error && typeof error === 'object' && 'status' in error
    ? Number(error.status)
    : 0;
export const retryable = (error: unknown) =>
  !statusOf(error) ||
  statusOf(error) >= 500 ||
  [401, 408, 429].includes(statusOf(error));
export const emptyWeek = (weekStart: string): WeeklyNote => ({
  weekStart,
  plan: '',
  review: '',
  updatedAt: null,
});

/** One account-scoped snapshot and ordered outbox. Credentials never enter this store. */
export class LocalWorkspace {
  private data: Snapshot;
  private rendered: Workspace = { tasks: [], projects: [] };
  private serial: Promise<unknown> = Promise.resolve();
  private running: Promise<void> | null = null;
  private controller = new AbortController();
  private listeners = new Set<() => void>();
  private watchedWeeks = new Set<string>();
  private revision = 0;
  error: string | null = null;
  loading = false;
  onChange: (() => void) | null = null;
  constructor(
    readonly user: User,
    private storage: LocalStorage,
    private api: Pick<ApiClient, 'request' | 'sync' | 'week'>,
    private id: () => string,
    private canSync: () => boolean = () => true,
    private includeNotes = false,
  ) {
    this.data = empty(user.id);
  }

  get state() {
    const workspace = this.data.queue.reduce(
      (current, item) =>
        isWorkspaceWrite(item)
          ? applyWorkspaceChange(current, item.change)
          : current,
      this.data.confirmed,
    );
    const weeks = { ...this.data.weeks };
    for (const item of this.data.queue)
      if (item.kind === 'week')
        weeks[item.week] = {
          ...(weeks[item.week] ?? emptyWeek(item.week)),
          ...item.patch,
        };
    this.rendered = reuseWorkspace(this.rendered, workspace);
    return {
      ...this.rendered,
      ready: this.data.ready,
      weeks,
      notes: projectedNotes(this.data),
      notesReady: this.data.notes !== undefined,
      hasAttachments: this.data.hasAttachments,
      remoteTaskIds: this.data.confirmed.tasks.flatMap((task) => [
        task.id,
        ...task.subtasks.map((child) => child.id),
      ]),
      pending: this.data.queue.length,
      stagedDeletes: this.data.queue
        .filter((item) => item.kind === 'task-delete')
        .map(({ id, title, notBefore }) => ({ id, title, notBefore })),
      failures: this.data.failures,
      error: this.error,
      loading: this.loading,
    };
  }
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  watchWeek(week: string) {
    this.watchedWeeks.add(week);
    return () => {
      this.watchedWeeks.delete(week);
    };
  }
  private publish() {
    for (const listener of this.listeners) listener();
  }
  private decode(raw: string | null) {
    if (!raw) return { data: empty(this.user.id), migrated: false };
    const unreadable =
      'The saved workspace could not be read. Local changes have been kept.';
    let payload: unknown;
    try {
      payload = JSON.parse(raw);
    } catch {
      throw new Error(unreadable);
    }
    if (
      payload &&
      typeof payload === 'object' &&
      'version' in payload &&
      typeof payload.version === 'number' &&
      payload.version > 4
    )
      throw new Error(
        'Reload the app to open this newer workspace. Local changes have been kept.',
      );
    const parsed = parseLocalSnapshot(payload);
    if (!parsed.ok || parsed.data.account !== this.user.id)
      throw new Error(unreadable);
    return parsed;
  }
  private async read() {
    const parsed = this.decode(await this.storage.get());
    if (parsed.migrated) {
      if (this.storage.mutate)
        return this.storage.mutate((raw) => {
          const current = this.decode(raw).data;
          return { value: JSON.stringify(current), result: current };
        });
      await this.storage.set(JSON.stringify(parsed.data));
    }
    return parsed.data;
  }
  private transaction<T>(
    action: (current: Snapshot) => { next: Snapshot; result: T },
  ) {
    const run = async () => {
      if (this.controller.signal.aborted)
        throw new Error('This workspace was closed.');
      const prepare = (current: Snapshot) => {
        if (this.controller.signal.aborted)
          throw new Error('This workspace was closed.');
        const { next, result } = action(current);
        if (this.controller.signal.aborted)
          throw new Error('This workspace was closed.');
        return { value: JSON.stringify(next), result: { next, result } };
      };
      const operation = async () => {
        const { value, result } = prepare(await this.read());
        await this.storage.set(value);
        return result;
      };
      const { next, result } = this.storage.mutate
        ? await this.storage.mutate((raw) => prepare(this.decode(raw).data))
        : this.storage.lock
          ? await this.storage.lock(operation)
          : await operation();
      if (!this.controller.signal.aborted) {
        this.data = next;
        this.revision++;
        this.publish();
      }
      return result;
    };
    const result = this.serial.then(run, run);
    this.serial = result.catch(() => {});
    return result;
  }
  restore() {
    const run = async () => {
      if (this.controller.signal.aborted) return;
      const value = await this.read();
      if (!this.controller.signal.aborted) {
        this.data = value;
        this.publish();
      }
    };
    const result = this.serial.then(run, run);
    this.serial = result.catch(() => {});
    return result;
  }
  async commit(transform: (current: Workspace) => Workspace, movedId?: string) {
    await this.transaction((current) => {
      this.data = current;
      const previous = this.state;
      const change = workspaceChange(
        previous,
        normalizeOrder(previous, transform(previous), movedId),
      );
      const queue =
        change.tasks.length || change.projects.length
          ? [
              ...current.queue,
              { id: this.id(), kind: 'workspace' as const, change },
            ]
          : current.queue;
      return { next: { ...current, queue }, result: true };
    });
    this.onChange?.();
    return true;
  }
  async stageTaskDelete(taskId: string) {
    const result = await this.transaction((current) => {
      this.data = current;
      const previous = this.state;
      const task = previous.tasks.find((root) => root.id === taskId);
      if (!task) return { next: current, result: null };
      const id = this.id();
      const notBefore = Date.now() + 8000;
      const change = workspaceChange(previous, {
        projects: previous.projects,
        tasks: previous.tasks.filter((root) => root.id !== taskId),
      });
      console.debug(
        'DBG-STAGED notBefore=' + notBefore + ' now=' + Date.now(),
      );
      return {
        next: {
          ...current,
          version: 4,
          queue: [
            ...current.queue,
            { id, kind: 'task-delete', title: task.title, notBefore, change },
          ],
        },
        result: { id, notBefore },
      };
    });
    this.onChange?.();
    return result;
  }
  async undoTaskDelete(id: string) {
    const result = await this.transaction((current) => {
      const item = current.queue.find((write) => write.id === id);
      if (item?.kind !== 'task-delete' || item.notBefore <= Date.now())
        return { next: current, result: false };
      return {
        next: {
          ...current,
          queue: current.queue.filter((write) => write.id !== id),
        },
        result: true,
      };
    });
    this.onChange?.();
    return result;
  }
  get nextWriteAt() {
    const item = this.data.queue[0];
    return item?.kind === 'task-delete' ? item.notBefore : null;
  }
  async saveNote(
    values: Pick<Note, 'title' | 'body'>,
    base?: Note,
    resolve = false,
  ) {
    const fields = noteFields.parse(values);
    const result = await this.transaction((current) => {
      if (!this.includeNotes || !current.notes)
        throw new Error('Connect once to load your notes.');
      const existing =
        base && projectedNotes(current).find((note) => note.id === base.id);
      if (base && (!existing || existing.revision !== base.revision))
        throw new Error(
          'This note has changed. Reopen it to review the latest version.',
        );
      const id = this.id();
      const now = new Date().toISOString();
      const draft: Note = existing
        ? {
            ...existing,
            ...fields,
            revision: existing.revision + 1,
            updatedAt: now,
          }
        : {
            ...fields,
            id: this.id(),
            revision: 1,
            createdAt: now,
            updatedAt: now,
          };
      const patch = {
        ...(existing?.title !== fields.title ? { title: fields.title } : {}),
        ...(existing?.body !== fields.body ? { body: fields.body } : {}),
      };
      if (existing && !Object.keys(patch).length && !resolve)
        return { next: current, result: existing };
      const mutation: NoteMutation = existing
        ? {
            method: 'PATCH',
            payload: {
              ...(resolve ? fields : patch),
              expectedRevision: existing.revision,
              mutationId: id,
            },
          }
        : {
            method: 'POST',
            payload: { id: draft.id, ...fields, mutationId: id },
          };
      return {
        next: {
          ...current,
          version: 4,
          queue: [...current.queue, { id, kind: 'note', mutation, draft }],
          failures:
            resolve && existing
              ? current.failures.filter(
                  (failure) =>
                    failure.write.kind !== 'note' ||
                    failure.write.draft.id !== existing.id,
                )
              : current.failures,
        },
        result: draft,
      };
    });
    this.onChange?.();
    return result;
  }

  async removeNote(note: Note, resolve = false) {
    await this.transaction((current) => {
      const existing = projectedNotes(current).find(
        (item) => item.id === note.id,
      );
      if (!existing || existing.revision !== note.revision)
        throw new Error('This note changed. Review it before deleting.');
      const id = this.id();
      return {
        next: {
          ...current,
          version: 4,
          queue: [
            ...current.queue,
            {
              id,
              kind: 'note',
              draft: existing,
              mutation: {
                method: 'DELETE',
                payload: {
                  expectedRevision: existing.revision,
                  mutationId: id,
                },
              },
            },
          ],
          failures: resolve
            ? current.failures.filter(
                (failure) =>
                  failure.write.kind !== 'note' ||
                  failure.write.draft.id !== note.id,
              )
            : current.failures,
        },
        result: undefined,
      };
    });
    this.onChange?.();
  }

  async dismissNoteFailures(noteId: string) {
    await this.transaction((current) => ({
      next: {
        ...current,
        failures: current.failures.filter(
          (failure) =>
            failure.write.kind !== 'note' || failure.write.draft.id !== noteId,
        ),
      },
      result: undefined,
    }));
  }

  private async sendNote(item: NoteWrite) {
    const { method, payload } = item.mutation;
    const path =
      method === 'POST'
        ? '/notes'
        : '/notes/' + encodeURIComponent(item.draft.id);
    const response = await this.api.request<{ note?: unknown; ok?: boolean }>(
      path,
      {
        method,
        body: JSON.stringify(payload),
        signal: this.includeNotes
          ? AbortSignal.any([
              this.controller.signal,
              AbortSignal.timeout(30_000),
            ])
          : this.controller.signal,
      },
    );
    if (method === 'DELETE') {
      if (response.ok !== true)
        throw new Error('Could not confirm note deletion.');
      return null;
    }
    return noteSchema.parse(response.note);
  }
  async saveWeek(
    week: string,
    patch: Partial<Pick<WeeklyNote, 'plan' | 'review'>>,
  ) {
    await this.transaction((current) => ({
      next: {
        ...current,
        queue: [...current.queue, { id: this.id(), kind: 'week', week, patch }],
      },
      result: true,
    }));
    this.onChange?.();
    return this.state.weeks[week];
  }
  async refreshWeek(week: string) {
    const revision = this.revision;
    const result = await this.api.week(week, this.controller.signal);
    await this.transaction((current) => ({
      next:
        revision === this.revision
          ? {
              ...current,
              weeks: { ...current.weeks, [week]: result.weeklyNote },
            }
          : current,
      result: undefined,
    }));
    return this.state.weeks[week] ?? result.weeklyNote;
  }
  async setAttachmentFlag(id: string, value: boolean) {
    await this.transaction((current) => ({
      next: {
        ...current,
        hasAttachments: { ...current.hasAttachments, [id]: value },
      },
      result: undefined,
    }));
  }
  async retry(failure: SyncFailure) {
    if (failure.write.kind === 'note') return false;
    await this.transaction((current) => ({
      next: {
        ...current,
        failures: current.failures.filter((item) => item.id !== failure.id),
        queue: [...current.queue, { ...failure.write, id: this.id() }],
      },
      result: undefined,
    }));
    this.onChange?.();
    return true;
  }
  /** Single flight, sequential writes, partial acknowledgement, then a quiet refresh. */
  sync() {
    if (this.running) return this.running;
    const run = () => this.drain();
    this.running = (this.storage.lead ? this.storage.lead(run) : run())
      .catch((error) => {
        console.debug('DBG-SYNC-ERR ' + message(error));
        if (!this.controller.signal.aborted) {
          this.error = message(error);
          this.publish();
        }
      })
      .finally(() => {
        this.running = null;
        if (
          this.data.queue.length &&
          !this.error &&
          this.nextWriteAt === null &&
          this.canSync()
        )
          this.onChange?.();
      });
    return this.running;
  }
  private async drain() {
    if (this.controller.signal.aborted || !this.canSync()) return;
    this.loading = true;
    this.error = null;
    this.publish();
    try {
      await this.restore();
      while (
        this.data.queue.length &&
        !this.controller.signal.aborted &&
        this.canSync()
      ) {
        if ((this.nextWriteAt ?? 0) > Date.now()) break;
        if (this.data.queue[0].kind === 'task-delete') {
          // Recheck the durable entry before sending it. Another tab may
          // have undone the deletion while this tab was waiting.
          await this.restore();
          if (
            !this.data.queue.length ||
            (this.nextWriteAt ?? 0) > Date.now() ||
            !this.canSync()
          )
            break;
        }
        const item = this.data.queue[0];
        console.debug(
          'DBG-DRAIN kind=' +
            item.kind +
            ' wait=' +
            ((this.nextWriteAt ?? 0) - Date.now()),
        );
        const parts: WorkspaceChange[] = [];
        let failure: unknown;
        let savedNote: Note | null = null;
        try {
          if (isWorkspaceWrite(item))
            await persistWorkspaceChange(
              item.change,
              (part) => parts.push(part),
              (path, options) =>
                this.api.request(path, {
                  ...options,
                  signal: this.includeNotes
                    ? AbortSignal.any([
                        this.controller.signal,
                        AbortSignal.timeout(30_000),
                      ])
                    : this.controller.signal,
                }),
            );
          else if (item.kind === 'note') savedNote = await this.sendNote(item);
          else
            await this.api.request(`/weeks/${item.week}`, {
              method: 'PATCH',
              body: JSON.stringify(item.patch),
              signal: this.includeNotes
                ? AbortSignal.any([
                    this.controller.signal,
                    AbortSignal.timeout(30_000),
                  ])
                : this.controller.signal,
            });
        } catch (error) {
          failure = error;
        }
        if (this.controller.signal.aborted) return;
        await this.transaction((current) => {
          if (item.kind === 'note') {
            if (failure && retryable(failure))
              return { next: current, result: undefined };
            const sameNote = (entry: Write) =>
              entry.kind === 'note' && entry.draft.id === item.draft.id;
            const rejected = failure ? current.queue.filter(sameNote) : [];
            const details =
              failure instanceof ApiError ? failure.details : null;
            const conflict = noteSchema.safeParse(
              details && typeof details === 'object' && 'current' in details
                ? details.current
                : null,
            );
            const rows = current.notes ?? [];
            const notes = failure
              ? conflict.success
                ? updateNotes(rows, [conflict.data])
                : statusOf(failure) === 404
                  ? updateNotes(rows, [], [item.draft.id])
                  : rows
              : savedNote
                ? updateNotes(rows, [savedNote])
                : updateNotes(rows, [], [item.draft.id]);
            return {
              next: {
                ...current,
                notes,
                queue: current.queue.filter(
                  (entry) =>
                    entry.id !== item.id && (!failure || !sameNote(entry)),
                ),
                failures: [
                  ...current.failures,
                  ...rejected.map((write) => ({
                    id: write.id,
                    message: message(failure),
                    write,
                  })),
                ],
              },
              result: undefined,
            };
          }
          let confirmed = current.confirmed;
          let remaining = isWorkspaceWrite(item) ? item.change : null;
          for (const part of parts) {
            confirmed = applyWorkspaceChange(confirmed, part);
            remaining = {
              tasks: remaining!.tasks.filter(
                (edit) => !part.tasks.some((saved) => saved.id === edit.id),
              ),
              projects: remaining!.projects.filter(
                (edit) => !part.projects.some((saved) => saved.id === edit.id),
              ),
            };
          }
          const pending =
            remaining && (remaining.tasks.length || remaining.projects.length);
          const keep =
            failure &&
            retryable(failure) &&
            (!isWorkspaceWrite(item) || pending);
          const write = isWorkspaceWrite(item)
            ? { ...item, change: remaining! }
            : item;
          const queue = current.queue.flatMap((entry) =>
            entry.id !== item.id ? [entry] : keep ? [write] : [],
          );
          const weeks =
            item.kind === 'week' && !failure
              ? {
                  ...current.weeks,
                  [item.week]: {
                    ...(current.weeks[item.week] ?? emptyWeek(item.week)),
                    ...item.patch,
                  },
                }
              : current.weeks;
          const failures =
            failure && !retryable(failure)
              ? [
                  ...current.failures,
                  { id: item.id, message: message(failure), write },
                ]
              : current.failures;
          return {
            next: { ...current, confirmed, queue, weeks, failures },
            result: undefined,
          };
        });
        if (failure && retryable(failure)) throw failure;
      }
      if (!this.canSync() || (this.nextWriteAt ?? 0) > Date.now()) return;
      const revision = this.revision;
      const cursor =
        this.includeNotes && !this.data.notes ? null : this.data.cursor;
      const delta = this.includeNotes
        ? await this.api.sync(cursor, this.controller.signal, true)
        : await this.api.sync(cursor, this.controller.signal);
      await this.transaction((current) => ({
        next:
          current.queue.length || revision !== this.revision
            ? current
            : {
                ...current,
                cursor: delta.cursor,
                ...(delta.notes
                  ? {
                      version: 4 as const,
                      notes: delta.full
                        ? delta.notes
                        : updateNotes(
                            current.notes ?? [],
                            delta.notes,
                            delta.deletedNoteIds,
                          ),
                    }
                  : {}),
                ready: true,
                confirmed: delta.full
                  ? { projects: delta.projects, tasks: nestTasks(delta.tasks) }
                  : applyWorkspaceChange(
                      current.confirmed,
                      deltaWorkspaceChange(current.confirmed, delta),
                    ),
                hasAttachments: delta.full
                  ? delta.hasAttachments
                  : (() => {
                      const flags = {
                        ...current.hasAttachments,
                        ...delta.hasAttachments,
                      };
                      for (const id of delta.deletedTaskIds) delete flags[id];
                      return flags;
                    })(),
              },
        result: undefined,
      }));
      for (const week of this.watchedWeeks) await this.refreshWeek(week);
    } catch (error) {
      console.debug('DBG-REFRESH-ERR ' + message(error));
      if (!this.controller.signal.aborted) this.error = message(error);
    } finally {
      this.loading = false;
      this.publish();
    }
  }
  dispose() {
    this.controller.abort();
    this.listeners.clear();
    this.onChange = null;
  }
}
