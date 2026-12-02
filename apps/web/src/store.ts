import { createId } from '@myactivity/shared/domain/ids';
import { toast } from 'sonner';
import { create } from 'zustand';
import {
  apiClient,
  fetchSession,
  queryClient,
  request,
  setRequestAccount,
  setUnauthorizedHandler,
} from './lib/query';
import { reorderVisibleTasks } from '@myactivity/shared/domain/task-order';
import {
  LocalWorkspace,
  type SyncFailure,
} from '@myactivity/shared/api/local-workspace';
import { createSyncSchedule } from '@myactivity/shared/api/sync-schedule';
import {
  cachedAccount,
  rememberAccount,
  workspaceStorage,
  accountStorageKey,
} from './lib/local-cache';
import {
  applyWorkspaceChange,
  normalizeOrder,
  workspaceChange,
} from '@myactivity/shared/domain/workspace-sync';
import { normalizeSchedule } from '@myactivity/shared/domain/types';
import type {
  Note,
  Project,
  Task,
  User,
  Workspace,
  WeeklyNote,
} from '@myactivity/shared/domain';

const empty: Workspace = { tasks: [], projects: [] };
export const api = request;
type Store = Workspace & {
  weeks: Record<string, WeeklyNote>;
  notes: Note[];
  notesReady: boolean;
  remoteTaskIds: string[];
  hasAttachments: Record<string, boolean>;
  user: User | null;
  mode: 'loading' | 'auth' | 'account' | 'error';
  bootError: string | null;
  syncError: string | null;
  pendingCount: number;
  online: boolean;
  failures: SyncFailure[];
  stagedDeletes: { id: string; title: string; notBefore: number }[];
  boot: () => Promise<void>;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
  commit: (next: Workspace, movedId?: string) => Promise<boolean>;
  addTask: (data: Partial<Task> & { title: string }) => Promise<boolean>;
  updateTask: (id: string, patch: Partial<Task>) => Promise<boolean>;
  removeTask: (id: string) => Promise<boolean>;
  reorderTasks: (
    visibleIds: string[],
    activeId: string,
    overId: string,
  ) => Promise<boolean>;
  saveProject: (project: Project) => Promise<boolean>;
  removeProject: (id: string) => Promise<boolean>;
};
let local: LocalWorkspace | null = null;
let workspaceChannel: BroadcastChannel | null = null;
let schedule: ReturnType<typeof createSyncSchedule> | null = null;
let booting: Promise<void> | null = null;
let epoch = 0;
function stop() {
  workspaceChannel?.close();
  workspaceChannel = null;
  schedule?.stop();
  schedule = null;
  local?.dispose();
  local = null;
}
function expire() {
  epoch++;
  stop();
  setRequestAccount(null);
  rememberAccount(null);
  queryClient.clear();
  useStore.setState({
    ...empty,
    weeks: {},
    notes: [],
    notesReady: false,
    remoteTaskIds: [],
    hasAttachments: {},
    user: null,
    mode: 'auth',
    pendingCount: 0,
    failures: [],
    stagedDeletes: [],
    syncError: null,
  });
}
setUnauthorizedHandler(expire);
async function openWorkspace(user: User) {
  stop();
  setRequestAccount(user.id);
  const channel =
    typeof BroadcastChannel === 'function'
      ? new BroadcastChannel(`myactivity.workspace:${user.id}`)
      : null;
  workspaceChannel = channel;
  const cache = new LocalWorkspace(
    user,
    workspaceStorage(user.id, () => {
      if (workspaceChannel === channel) channel?.postMessage(null);
    }),
    apiClient,
    () => createId(),
    () => document.visibilityState !== 'hidden' && navigator.onLine,
    true,
  );
  local = cache;
  if (channel)
    channel.onmessage = () => {
      void cache.restore().catch(() => {});
    };
  const shown = new Set<string>();
  const undoToasts = new Set<string>();
  cache.subscribe(() => {
    if (local !== cache) return;
    const state = cache.state;
    useStore.setState({
      projects: state.projects,
      tasks: state.tasks,
      weeks: state.weeks,
      notes: state.notes,
      notesReady: state.notesReady,
      remoteTaskIds: state.remoteTaskIds,
      hasAttachments: state.hasAttachments,
      pendingCount: state.pending,
      failures: state.failures,
      stagedDeletes: state.stagedDeletes,
      syncError: state.error,
      mode: state.ready ? 'account' : state.error ? 'error' : 'loading',
      bootError: state.error,
      user,
    });
    const staged = new Set(state.stagedDeletes.map((deletion) => deletion.id));
    for (const id of undoToasts) {
      if (staged.has(id)) continue;
      toast.dismiss('task-delete:' + id);
      undoToasts.delete(id);
    }
    for (const deletion of state.stagedDeletes) {
      const duration = deletion.notBefore - Date.now();
      if (duration <= 0 || undoToasts.has(deletion.id)) continue;
      undoToasts.add(deletion.id);
      toast('Task deleted', {
        id: 'task-delete:' + deletion.id,
        duration,
        action: {
          label: 'Undo',
          onClick: () => void undoPlannerDeletion(deletion.id),
        },
      });
    }
    for (const failure of state.failures)
      if (failure.write.kind === 'note') {
        if (!shown.has(failure.id))
          toast.error(
            'A note needs review. Open Notes to see the saved draft.',
          );
        shown.add(failure.id);
      } else if (!shown.has(failure.id)) {
        shown.add(failure.id);
        toast.error(failure.message, {
          description:
            'This change was rolled back. Your other changes were kept.',
          duration: 10000,
          action: {
            label: 'Retry',
            onClick: () => {
              void cache.retry(failure);
            },
          },
        });
      }
  });
  await cache.restore();
  if (local !== cache) return;
  schedule = createSyncSchedule(
    async () => {
      await cache.sync();
    },
    60_000,
    () => (cache.error ? null : cache.nextWriteAt),
  );
  cache.onChange = () => schedule?.request();
  schedule.setState(document.visibilityState !== 'hidden', navigator.onLine);
}
export function startWorkspaceEvents() {
  const update = () => {
    useStore.setState({ online: navigator.onLine });
    schedule?.setState(document.visibilityState !== 'hidden', navigator.onLine);
  };
  const storage = (event: StorageEvent) => {
    if (event.key === accountStorageKey) {
      epoch++;
      const previousBoot = booting;
      stop();
      queryClient.clear();
      useStore.setState({
        ...empty,
        user: null,
        weeks: {},
        notes: [],
        notesReady: false,
        remoteTaskIds: [],
        hasAttachments: {},
        pendingCount: 0,
        failures: [],
        stagedDeletes: [],
        mode: 'loading',
      });
      if (previousBoot)
        void previousBoot.finally(() => useStore.getState().boot());
      else void useStore.getState().boot();
    }
  };
  window.addEventListener('online', update);
  window.addEventListener('offline', update);
  window.addEventListener('focus', update);
  document.addEventListener('visibilitychange', update);
  window.addEventListener('storage', storage);
  update();
  return () => {
    window.removeEventListener('online', update);
    window.removeEventListener('offline', update);
    window.removeEventListener('focus', update);
    document.removeEventListener('visibilitychange', update);
    window.removeEventListener('storage', storage);
    stop();
  };
}
export const getLocalWorkspace = () => {
  if (!local) throw new Error('The workspace is unavailable.');
  return local;
};
export const useStore = create<Store>((set, get) => ({
  ...empty,
  weeks: {},
  notes: [],
  notesReady: false,
  remoteTaskIds: [],
  hasAttachments: {},
  user: null,
  mode: 'loading',
  bootError: null,
  syncError: null,
  pendingCount: 0,
  failures: [],
  stagedDeletes: [],
  online: true,
  boot: () => {
    if (booting) return booting;
    const current = ++epoch;
    booting = (async () => {
      try {
        const cached = cachedAccount();
        if (cached) await openWorkspace(cached);
        const { user } = await fetchSession();
        if (current !== epoch) return;
        if (local?.user.id !== user.id) {
          queryClient.clear();
          set({
            ...empty,
            notes: [],
            notesReady: false,
            stagedDeletes: [],
            user,
            mode: 'loading',
          });
          await openWorkspace(user);
        }
        rememberAccount(user);
      } catch (error) {
        if (current !== epoch) return;
        const status =
          error && typeof error === 'object' && 'status' in error
            ? Number(error.status)
            : 0;
        if (status === 401) expire();
        else
          set({
            mode: local?.state.ready ? 'account' : 'error',
            bootError:
              error instanceof Error
                ? error.message
                : 'Could not load your workspace.',
          });
      }
    })().finally(() => {
      booting = null;
    });
    return booting;
  },
  refresh: async () => {
    if (local) await local.sync();
  },
  logout: async () => {
    if (get().pendingCount > 0) {
      toast.error('Let your pending changes sync before signing out.');
      return;
    }
    // Sign-out is rare and Better Auth's client is large; load it only when
    // needed so it stays out of the workspace boot chunk.
    const { authClient } = await import('@/lib/auth-client');
    const result = await authClient.signOut();
    if (result.error) {
      toast.error(
        result.error.message ?? 'Could not sign out. Reconnect and retry.',
      );
      return;
    }
    expire();
  },
  commit: async (next, movedId) => {
    if (!local) return false;
    try {
      const current = get();
      // Capture rank changes before making the sparse edit used for rebasing.
      // An array-only reorder otherwise disappears from workspaceChange.
      const change = workspaceChange(
        current,
        normalizeOrder(current, next, movedId),
      );
      console.debug(
        'DBG-COMMIT ' +
          JSON.stringify(
            change.tasks.map((edit) => ({
              id: edit.id,
              patch: edit.patch,
              hasAfter: Boolean(edit.after),
            })),
          ),
      );
      return await local.commit(
        (current) => applyWorkspaceChange(current, change),
        movedId,
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Could not save on this device.',
      );
      return false;
    }
  },
  addTask: async (data) => {
    const newTask: Task = {
      id: createId(),
      title: data.title.trim(),
      notes: data.notes ?? '',
      projectId: data.projectId ?? null,
      parentId: null,
      done: data.done ?? false,
      date: data.date ?? null,
      ...(data.dayPart !== undefined ? { dayPart: data.dayPart } : {}),
      time: data.date ? (data.time ?? null) : null,
      end_time: data.date && data.time ? (data.end_time ?? null) : null,
      createdAt: data.createdAt ?? Date.now(),
      completedAt: data.done ? (data.completedAt ?? Date.now()) : null,
      position:
        data.position ??
        Math.max(-1024, ...get().tasks.map((task) => task.position)) + 1024,
      subtasks: data.subtasks ?? [],
    };
    return get().commit({
      projects: get().projects,
      tasks: [...get().tasks, normalizeSchedule(newTask)],
    });
  },
  updateTask: async (id, patch) => {
    const { subtasks: nextSubtasks, ...fields } = patch;
    const tasks = get().tasks.map((task) => {
      if (task.id === id) {
        const next = {
          ...task,
          ...fields,
          id: task.id,
          subtasks: nextSubtasks ?? task.subtasks,
        };
        return normalizeSchedule(next);
      }
      const children = task.subtasks.map((subtask) => {
        if (subtask.id !== id) return subtask;
        const nextChild = {
          ...subtask,
          ...fields,
          id: subtask.id,
          date:
            fields.date === undefined ? (subtask.date ?? null) : fields.date,
          time:
            fields.time === undefined ? (subtask.time ?? null) : fields.time,
          end_time:
            fields.end_time === undefined
              ? (subtask.end_time ?? null)
              : fields.end_time,
        };
        return normalizeSchedule(nextChild);
      });
      return children.some((subtask, index) => subtask !== task.subtasks[index])
        ? { ...task, subtasks: children }
        : task;
    });
    return get().commit({ projects: get().projects, tasks });
  },
  reorderTasks: async (visibleIds, activeId, overId) =>
    get().commit(
      {
        projects: get().projects,
        tasks: reorderVisibleTasks(get().tasks, visibleIds, activeId, overId),
      },
      activeId,
    ),
  removeTask: async (id) =>
    get().commit({
      projects: get().projects,
      tasks: get()
        .tasks.filter((task) => task.id !== id)
        .map((task) => ({
          ...task,
          subtasks: task.subtasks.filter((subtask) => subtask.id !== id),
        })),
    }),
  saveProject: async (project) => {
    const existing = get().projects.some((item) => item.id === project.id);
    return get().commit({
      tasks: get().tasks,
      projects: existing
        ? get().projects.map((item) =>
            item.id === project.id ? { ...item, ...project } : item,
          )
        : [...get().projects, project],
    });
  },
  removeProject: async (id) =>
    get().commit({
      projects: get().projects.filter((project) => project.id !== id),
      tasks: get().tasks.map((task) => ({
        ...task,
        projectId: task.projectId === id ? null : task.projectId,
        subtasks: task.subtasks.map((subtask) => ({
          ...subtask,
          projectId:
            task.projectId === id
              ? null
              : (subtask.projectId ?? task.projectId),
        })),
      })),
    }),
}));

export async function undoPlannerDeletion(id: string) {
  try {
    if (await local?.undoTaskDelete(id)) toast.success('Task restored');
  } catch {
    toast.error('Could not undo this deletion.');
  }
}

export async function deletePlannerTask(id: string) {
  try {
    console.debug('DBG-STAGE notesReady=' + useStore.getState().notesReady);
    if (!useStore.getState().notesReady) {
      toast.error('Connect to sync before deleting a task in the planner.');
      return false;
    }
    return Boolean(await local?.stageTaskDelete(id));
  } catch {
    toast.error('Could not save this deletion on this device.');
    return false;
  }
}
