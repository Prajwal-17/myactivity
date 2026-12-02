import {
  sortWriting,
  writingContentSchema,
  writingEntrySchema,
  writingPatchSchema,
  type WritingEntry,
  type User,
  type WeeklyNote,
  type Workspace,
} from '../domain/index';
import {
  applyWorkspaceChange,
  normalizeOrder,
  reuseWorkspace,
  workspaceChange,
  type WorkspaceChange,
} from '../domain/workspace-sync';
import { nestTasks } from '../domain/task-resources';
import { dayKey, timeKey } from '../domain/dates';
import { persistWorkspaceChange } from './persistence';
import type { ApiClient } from './index';
import {
  localSnapshotSchema,
  recoverableSnapshotSchema,
} from './local-snapshot';

export type LocalStorage = {
  get: () => Promise<string | null>;
  set: (value: string) => Promise<void>;
  lock?: <T>(action: () => Promise<T>) => Promise<T>;
  lead?: (action: () => Promise<void>) => Promise<void>;
};
export class UnreadableWorkspaceError extends Error {
  constructor() {
    super(
      'The saved workspace could not be read. Local changes have been kept.',
    );
  }
}
type Write =
  | { id: string; kind: 'workspace'; change: WorkspaceChange }
  | {
      id: string;
      kind: 'writing';
      entryId: string;
      before?: WritingEntry;
      after?: WritingEntry;
    }
  | {
      id: string;
      kind: 'week';
      week: string;
      patch: Partial<Pick<WeeklyNote, 'plan' | 'review'>>;
    };
export type SyncFailure = { id: string; message: string; write: Write };
type Snapshot = {
  version: 1;
  account: string;
  ready: boolean;
  writing: WritingEntry[];
  writingReady: boolean;
  confirmed: Workspace;
  hasAttachments: Record<string, boolean>;
  weeks: Record<string, WeeklyNote>;
  queue: Write[];
  failures: SyncFailure[];
};
const empty = (account: string): Snapshot => ({
  version: 1,
  account,
  ready: false,
  writing: [],
  writingReady: false,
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
  private writingWatchers = 0;
  private revision = 0;
  error: string | null = null;
  loading = false;
  onChange: (() => void) | null = null;
  constructor(
    readonly user: User,
    private storage: LocalStorage,
    private api: Pick<ApiClient, 'request' | 'resources' | 'week'>,
    private id: () => string,
  ) {
    this.data = empty(user.id);
  }

  get state() {
    const workspace = this.data.queue.reduce(
      (current, item) =>
        item.kind === 'workspace'
          ? applyWorkspaceChange(current, item.change)
          : current,
      this.data.confirmed,
    );
    const weeks = { ...this.data.weeks };
    const writing = new Map(
      this.data.writing.map((entry) => [entry.id, entry]),
    );
    for (const item of this.data.queue)
      if (item.kind === 'writing') {
        if (item.after) writing.set(item.entryId, item.after);
        else writing.delete(item.entryId);
      }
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
      writing: sortWriting([...writing.values()]),
      writingReady: this.data.writingReady,
      hasAttachments: this.data.hasAttachments,
      remoteTaskIds: this.data.confirmed.tasks.flatMap((task) => [
        task.id,
        ...task.subtasks.map((child) => child.id),
      ]),
      pending: this.data.queue.length,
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
  watchWriting() {
    this.writingWatchers++;
    this.onChange?.();
    return () => {
      this.writingWatchers = Math.max(0, this.writingWatchers - 1);
    };
  }
  async saveWriting(
    content: string,
    entryId?: string,
    date?: string,
    time?: string,
  ) {
    const text = writingContentSchema.parse(content);
    writingPatchSchema.parse({ content: text, date, time });
    const result = await this.transaction(async (current) => {
      this.data = current;
      const before = entryId
        ? this.state.writing.find((entry) => entry.id === entryId)
        : undefined;
      if (entryId && !before)
        throw new Error('Writing entry not found. Your draft is still here.');
      const now = new Date().toISOString();
      const after: WritingEntry = {
        id: entryId ?? this.id(),
        content: text,
        date: date ?? before?.date ?? dayKey(),
        time: time ?? before?.time ?? timeKey(new Date(now)),
        createdAt: before?.createdAt ?? now,
        updatedAt: now,
      };
      return {
        next: {
          ...current,
          queue: [
            ...current.queue,
            {
              id: this.id(),
              kind: 'writing' as const,
              entryId: after.id,
              before,
              after,
            },
          ],
        },
        result: after,
      };
    });
    this.onChange?.();
    return result;
  }
  async deleteWriting(entryId: string) {
    await this.transaction(async (current) => {
      this.data = current;
      const before = this.state.writing.find((entry) => entry.id === entryId);
      if (!before) throw new Error('Writing entry not found.');
      return {
        next: {
          ...current,
          queue: [
            ...current.queue,
            { id: this.id(), kind: 'writing' as const, entryId, before },
          ],
        },
        result: undefined,
      };
    });
    this.onChange?.();
  }
  private async refreshWriting() {
    const revision = this.revision;
    const result = await this.api.request<{ writing: WritingEntry[] }>(
      '/writing',
      { signal: this.controller.signal },
    );
    const writing = writingEntrySchema.array().parse(result.writing);
    await this.transaction(async (current) => ({
      next:
        revision === this.revision
          ? { ...current, writing, writingReady: true }
          : current,
      result: undefined,
    }));
  }
  private publish() {
    for (const listener of this.listeners) listener();
  }
  private async read() {
    const raw = await this.storage.get();
    if (!raw) return empty(this.user.id);
    try {
      const snapshot: unknown = JSON.parse(raw);
      const parsed = localSnapshotSchema.safeParse(snapshot);
      const usable = parsed.success
        ? parsed
        : recoverableSnapshotSchema.safeParse(snapshot);
      if (usable.success && usable.data.account === this.user.id)
        return usable.data;
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
    }
    throw new UnreadableWorkspaceError();
  }
  private transaction<T>(
    action: (current: Snapshot) => Promise<{ next: Snapshot; result: T }>,
  ) {
    const run = async () => {
      if (this.controller.signal.aborted)
        throw new Error('This workspace was closed.');
      const operation = async () => {
        if (this.controller.signal.aborted)
          throw new Error('This workspace was closed.');
        const { next, result } = await action(await this.read());
        if (this.controller.signal.aborted)
          throw new Error('This workspace was closed.');
        await this.storage.set(JSON.stringify(next));
        if (!this.controller.signal.aborted) {
          this.data = next;
          this.revision++;
          this.publish();
        }
        return result;
      };
      return this.storage.lock ? this.storage.lock(operation) : operation();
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
    await this.transaction(async (current) => {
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
  async saveWeek(
    week: string,
    patch: Partial<Pick<WeeklyNote, 'plan' | 'review'>>,
  ) {
    await this.transaction(async (current) => ({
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
    await this.transaction(async (current) => ({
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
    await this.transaction(async (current) => ({
      next: {
        ...current,
        hasAttachments: { ...current.hasAttachments, [id]: value },
      },
      result: undefined,
    }));
  }
  async retry(failure: SyncFailure) {
    await this.transaction(async (current) => ({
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
        if (!this.controller.signal.aborted) {
          this.error = message(error);
          this.publish();
        }
      })
      .finally(() => {
        this.running = null;
        if (this.data.queue.length && !this.error) this.onChange?.();
      });
    return this.running;
  }
  private async drain() {
    if (this.controller.signal.aborted) return;
    this.loading = true;
    this.error = null;
    this.publish();
    try {
      await this.restore();
      while (this.data.queue.length && !this.controller.signal.aborted) {
        const item = this.data.queue[0];
        const parts: WorkspaceChange[] = [];
        let failure: unknown;
        let savedWriting: WritingEntry | undefined;
        try {
          if (item.kind === 'workspace')
            await persistWorkspaceChange(
              item.change,
              (part) => parts.push(part),
              (path, options) =>
                this.api.request(path, {
                  ...options,
                  signal: this.controller.signal,
                }),
            );
          else if (item.kind === 'writing') {
            const path = item.before
              ? `/writing/${encodeURIComponent(item.entryId)}`
              : '/writing';
            try {
              const result = await this.api.request<{ writing: WritingEntry }>(
                path,
                {
                  method: !item.after
                    ? 'DELETE'
                    : item.before
                      ? 'PATCH'
                      : 'POST',
                  ...(item.after
                    ? {
                        body: JSON.stringify(
                          item.before
                            ? {
                                ...(item.after.content !==
                                  item.before.content ||
                                (item.after.date === item.before.date &&
                                  item.after.time === item.before.time)
                                  ? { content: item.after.content }
                                  : {}),
                                ...(item.after.date !== item.before.date
                                  ? { date: item.after.date }
                                  : {}),
                                ...(item.after.time !== item.before.time
                                  ? { time: item.after.time }
                                  : {}),
                              }
                            : {
                                id: item.after.id,
                                content: item.after.content,
                                createdAt: item.after.createdAt,
                                date: item.after.date,
                                time: item.after.time,
                              },
                        ),
                      }
                    : {}),
                  signal: this.controller.signal,
                },
              );
              if (item.after)
                savedWriting = writingEntrySchema.parse(result.writing);
            } catch (error) {
              if (item.after || statusOf(error) !== 404) throw error;
            }
          } else
            await this.api.request(`/weeks/${item.week}`, {
              method: 'PATCH',
              body: JSON.stringify(item.patch),
              signal: this.controller.signal,
            });
        } catch (error) {
          failure = error;
        }
        if (this.controller.signal.aborted) return;
        await this.transaction(async (current) => {
          let confirmed = current.confirmed;
          let remaining = item.kind === 'workspace' ? item.change : null;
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
            (item.kind !== 'workspace' || pending);
          const write =
            item.kind === 'workspace' ? { ...item, change: remaining! } : item;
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
          const writing =
            item.kind === 'writing' && !failure
              ? [
                  ...current.writing.filter(
                    (entry) => entry.id !== item.entryId,
                  ),
                  ...(savedWriting ? [savedWriting] : []),
                ]
              : current.writing;
          return {
            next: { ...current, confirmed, queue, weeks, failures, writing },
            result: undefined,
          };
        });
        if (failure && retryable(failure)) throw failure;
      }
      const revision = this.revision;
      const resources = await this.api.resources(this.controller.signal);
      await this.transaction(async (current) => ({
        next:
          !current.queue.length && revision === this.revision
            ? {
                ...current,
                ready: true,
                confirmed: {
                  projects: resources.projects,
                  tasks: nestTasks(resources.tasks),
                },
                hasAttachments: resources.hasAttachments,
              }
            : current,
        result: undefined,
      }));
      for (const week of this.watchedWeeks) await this.refreshWeek(week);
      if (this.writingWatchers) await this.refreshWriting();
    } catch (error) {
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
