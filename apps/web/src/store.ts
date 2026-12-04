import { authClient } from '@/lib/auth-client';
import { toast } from 'sonner';
import { create } from 'zustand';
import {
  clearRequestAccount,
  openRequestAccount,
  fetchSession,
  queryClient,
  request,
  setUnauthorizedHandler,
  trashQueryKey,
} from './lib/query';
import { reorderVisibleTasks } from '@myactivity/shared/domain/task-order';
import {
  LocalWorkspace,
  UnreadableWorkspaceError,
  type SyncFailure,
} from '@myactivity/shared/api/local-workspace';
import { connectWorkspace } from '@myactivity/shared/api/realtime-workspace';
import type { TaskPurge } from '@myactivity/shared/api/workspace-protocol';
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
import type { Project, Task, User, Workspace } from '@myactivity/shared/domain';

const empty: Workspace = { tasks: [], projects: [] };
export const api = request;
type NewTask = Partial<Task> & { title: string };
type Store = Workspace & {
  remoteTaskIds: string[];
  hasAttachments: Record<string, boolean>;
  user: User | null;
  mode: 'loading' | 'auth' | 'account' | 'error';
  bootError: string | null;
  canRecoverWorkspace: boolean;
  syncError: string | null;
  pendingCount: number;
  online: boolean;
  failures: SyncFailure[];
  boot: (recover?: boolean) => Promise<void>;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
  commit: (
    next: Workspace,
    movedId?: string,
    restoreId?: string | ReadonlySet<string>,
  ) => Promise<boolean>;
  addTask: (data: NewTask) => Promise<boolean>;
  addTasks: (items: NewTask[]) => Promise<boolean>;
  updateTask: (id: string, patch: Partial<Task>) => Promise<boolean>;
  removeTask: (id: string) => Promise<boolean>;
  permanentlyDeleteTasks: (target: TaskPurge) => Promise<void>;
  reorderTasks: (
    visibleIds: string[],
    activeId: string,
    overId: string,
  ) => Promise<boolean>;
  saveProject: (project: Project) => Promise<boolean>;
  duplicateProject: (id: string) => Promise<string | null>;
  removeProject: (id: string) => Promise<boolean>;
};
let local: LocalWorkspace | null = null;
let realtimeWorkspace: ReturnType<typeof connectWorkspace> | null = null;
let workspaceChannel: BroadcastChannel | null = null;
let unsubscribeTrash: (() => void) | null = null;
let booting: Promise<void> | null = null;
let epoch = 0;
function stop() {
  unsubscribeTrash?.();
  unsubscribeTrash = null;
  realtimeWorkspace?.stop();
  realtimeWorkspace = null;
  workspaceChannel?.close();
  workspaceChannel = null;
  local?.dispose();
  local = null;
  clearRequestAccount();
}
function expire() {
  epoch++;
  stop();
  rememberAccount(null);
  queryClient.clear();
  useStore.setState({
    ...empty,
    remoteTaskIds: [],
    hasAttachments: {},
    user: null,
    mode: 'auth',
    pendingCount: 0,
    failures: [],
    syncError: null,
  });
}
setUnauthorizedHandler(expire);
async function openWorkspace(user: User, recover = false) {
  stop();
  useStore.setState({ canRecoverWorkspace: false });
  const { api, channel } = openRequestAccount(user.id);
  const invalidateTrash = () => {
    void queryClient.invalidateQueries({ queryKey: trashQueryKey(user.id) });
  };
  unsubscribeTrash = channel.subscribe((event) => {
    if (event === 'ready' || event === 'changed') invalidateTrash();
  });
  const storage = workspaceStorage(user.id);
  const cache = new LocalWorkspace(user, storage, api, () =>
    crypto.randomUUID(),
  );
  local = cache;
  const shown = new Set<string>();
  cache.subscribe(() => {
    if (local !== cache) return;
    const state = cache.state;
    const queued = useStore.getState().pendingCount;
    useStore.setState({
      projects: state.projects,
      tasks: state.tasks,
      remoteTaskIds: state.remoteTaskIds,
      hasAttachments: state.hasAttachments,
      pendingCount: state.pending,
      failures: state.failures,
      syncError: state.error,
      mode: state.ready ? 'account' : state.error ? 'error' : 'loading',
      bootError: state.error,
      user,
    });
    if (queued > 0 && state.pending === 0) invalidateTrash();
    for (const failure of state.failures)
      if (!shown.has(failure.id)) {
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
  if (recover) {
    await storage.lock(async () => {
      if (local !== cache) return;
      const snapshot = await storage.get();
      try {
        await cache.restore();
      } catch (error) {
        if (!(error instanceof UnreadableWorkspaceError)) throw error;
        if (local === cache) await storage.archive(snapshot);
      }
    });
    await cache.restore();
  } else await cache.restore();
  if (local !== cache) return;
  const realtime = connectWorkspace(cache, channel, () => api.session());
  realtimeWorkspace = realtime;
  if ('BroadcastChannel' in window) {
    const tabs = new BroadcastChannel('myactivity.workspace:' + user.id);
    workspaceChannel = tabs;
    tabs.onmessage = () => realtime.request();
    cache.onChange = () => {
      tabs.postMessage(null);
      realtime.request();
    };
  }
  realtime.setState(document.visibilityState !== 'hidden', navigator.onLine);
}
export function startWorkspaceEvents() {
  const update = () => {
    useStore.setState({ online: navigator.onLine });
    realtimeWorkspace?.setState(
      document.visibilityState !== 'hidden',
      navigator.onLine,
    );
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
        remoteTaskIds: [],
        hasAttachments: {},
        pendingCount: 0,
        failures: [],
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
  remoteTaskIds: [],
  hasAttachments: {},
  user: null,
  mode: 'loading',
  bootError: null,
  canRecoverWorkspace: false,
  syncError: null,
  pendingCount: 0,
  failures: [],
  online: true,
  boot: (recover = false) => {
    if (booting) return booting;
    const recoveryAccount = get().canRecoverWorkspace ? get().user?.id : null;
    const current = ++epoch;
    booting = (async () => {
      let verified = false;
      try {
        const cached = cachedAccount();
        let unreadableCache = false;
        if (cached && !recover) {
          try {
            await openWorkspace(cached);
          } catch (error) {
            if (!(error instanceof UnreadableWorkspaceError)) throw error;
            unreadableCache = true;
          }
        }
        const { user } = await fetchSession();
        if (current !== epoch) return;
        verified = true;
        if (unreadableCache || recover || local?.user.id !== user.id) {
          queryClient.clear();
          set({
            ...empty,
            user,
            mode: 'loading',
          });
          await openWorkspace(user, recover && recoveryAccount === user.id);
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
            canRecoverWorkspace:
              verified && error instanceof UnreadableWorkspaceError,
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
    const result = await authClient.signOut();
    if (result.error) {
      toast.error(
        result.error.message ?? 'Could not sign out. Reconnect and retry.',
      );
      return;
    }
    expire();
  },
  commit: async (next, movedId, restoreId) => {
    if (!local) return false;
    try {
      const before = get();
      const restoreIds =
        typeof restoreId === 'string' ? new Set([restoreId]) : restoreId;
      const change = workspaceChange(
        before,
        normalizeOrder(before, next, movedId, restoreIds),
      );
      return await local.commit(
        (current) => applyWorkspaceChange(current, change),
        movedId,
        restoreIds,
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
  addTask: (data) => get().addTasks([data]),
  addTasks: (items) => {
    const { projects, tasks, commit } = get();
    const last = tasks.reduce(
      (position, task) => Math.max(position, task.position),
      -1024,
    );
    const now = Date.now();
    const added: Task[] = items.map((data, index) => ({
      id: data.id ?? crypto.randomUUID(),
      title: data.title.trim(),
      notes: data.notes ?? '',
      projectId: data.projectId ?? null,
      parentId: null,
      headingId: data.headingId,
      done: data.done ?? false,
      date: data.date ?? null,
      undatedList: data.undatedList,
      time: data.date ? (data.time ?? null) : null,
      createdAt: data.createdAt ?? now,
      completedAt: data.done ? (data.completedAt ?? now) : null,
      position: data.position ?? last + (index + 1) * 1024,
      subtasks: data.subtasks ?? [],
    }));
    return commit({ projects, tasks: [...tasks, ...added] });
  },
  updateTask: async (id, patch) => {
    const { subtasks: nextSubtasks, ...fields } = patch;
    const tasks = get().tasks.map((task) => {
      if (task.id === id)
        return {
          ...task,
          ...fields,
          id: task.id,
          subtasks: nextSubtasks ?? task.subtasks,
        };
      const children = task.subtasks.map((subtask) =>
        subtask.id === id ? { ...subtask, ...fields, id: subtask.id } : subtask,
      );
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
  permanentlyDeleteTasks: async (target) => {
    const { online, pendingCount } = get();
    if (!online) throw new Error('Reconnect to delete tasks permanently.');
    if (pendingCount)
      throw new Error('Let pending changes sync, then try again.');
    const workspace = local;
    await request('/tasks/purge', {
      method: 'POST',
      body: JSON.stringify(target),
    });
    if (local === workspace) await get().refresh();
  },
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
  duplicateProject: async (id) => {
    const { projects, tasks, commit } = get();
    const original = projects.find((project) => project.id === id);
    if (!original) return null;
    const project = {
      ...original,
      id: crypto.randomUUID(),
      name: `${original.name.slice(0, 53).trimEnd()} (copy)`,
      archived: false,
    };
    const createdAt = Date.now();
    const copies = tasks
      .filter((task) => task.projectId === id)
      .map((task) => {
        const taskId = crypto.randomUUID();
        return {
          ...task,
          id: taskId,
          projectId: project.id,
          createdAt,
          subtasks: task.subtasks.map((subtask) => ({
            ...subtask,
            id: crypto.randomUUID(),
            parentId: taskId,
            projectId: project.id,
            createdAt,
          })),
        };
      });
    const saved = await commit({
      projects: [...projects, project],
      tasks: [...tasks, ...copies],
    });
    return saved ? project.id : null;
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
