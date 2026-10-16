import { nestTasks } from '@myactivity/shared/domain/task-resources';
import { authClient } from '@/lib/auth-client';
import { toast } from 'sonner';
import { create } from 'zustand';
import {
  fetchResources,
  fetchSession,
  queryClient,
  request,
} from './lib/query';
import { reorderVisibleTasks } from '@myactivity/shared/domain/task-order';
import { persistWorkspaceChange } from './lib/workspace-persistence';
import {
  applyWorkspaceChange,
  normalizeOrder,
  workspaceChange,
  WorkspaceSync,
} from '@myactivity/shared/domain/workspace-sync';
import type { Project, Task, User, Workspace } from '@myactivity/shared/domain';

const empty: Workspace = { tasks: [], projects: [] };
export const api = request;

type Store = Workspace & {
  hasAttachments: Record<string, boolean>;
  user: User | null;
  mode: 'loading' | 'auth' | 'account' | 'error';
  bootError: string | null;
  pendingCount: number;
  boot: () => Promise<void>;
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

let sync: WorkspaceSync;
function createSync(workspace: Workspace) {
  return new WorkspaceSync(
    workspace,
    persistWorkspaceChange,
    (next, count) => {
      useStore.setState({ ...next, pendingCount: count });
    },
    (error, remaining) => {
      toast.error(
        error instanceof Error ? error.message : 'Unable to save your change.',
        {
          description: 'Your other changes were kept.',
          duration: 10000,
          action: {
            label: 'Retry',
            onClick: () => {
              const current = useStore.getState();
              void current.commit(applyWorkspaceChange(current, remaining));
            },
          },
        },
      );
    },
  );
}

export const useStore = create<Store>((set, get) => ({
  ...empty,
  hasAttachments: {},
  user: null,
  mode: 'loading',
  bootError: null,
  pendingCount: 0,
  boot: async () => {
    set({ user: null, mode: 'loading', bootError: null });
    try {
      const session = await fetchSession();
      set({ user: session.user, mode: 'loading' });
      const resources = await fetchResources();
      const workspace = {
        projects: resources.projects,
        tasks: nestTasks(resources.tasks),
      };
      sync = createSync(workspace);
      set({
        ...workspace,
        hasAttachments: resources.hasAttachments,
        user: session.user,
        mode: 'account',
        bootError: null,
      });
    } catch (error) {
      const status =
        error instanceof Error
          ? (error as Error & { status?: number }).status
          : undefined;
      if (status === 401) {
        set({ ...empty, user: null, mode: 'auth', bootError: null });
      } else {
        set({
          mode: 'error',
          bootError:
            error instanceof Error
              ? error.message
              : 'Could not load your tasks. Check your connection and try again.',
        });
      }
    }
  },
  logout: async () => {
    if (get().pendingCount > 0) return;
    if (get().mode === 'account') await authClient.signOut();
    queryClient.clear();
    set({
      ...empty,
      hasAttachments: {},
      user: null,
      mode: 'auth',
      bootError: null,
    });
  },
  commit: async (next, movedId) => {
    const previous = { projects: get().projects, tasks: get().tasks };
    sync ??= createSync(previous);
    return sync.enqueue(
      workspaceChange(previous, normalizeOrder(previous, next, movedId)),
    );
  },
  addTask: async (data) => {
    const newTask: Task = {
      id: crypto.randomUUID(),
      title: data.title.trim(),
      notes: data.notes ?? '',
      projectId: data.projectId ?? null,
      parentId: null,
      done: data.done ?? false,
      date: data.date ?? null,
      time: data.date ? (data.time ?? null) : null,
      createdAt: data.createdAt ?? Date.now(),
      completedAt: data.done ? (data.completedAt ?? Date.now()) : null,
      position:
        data.position ??
        Math.max(-1024, ...get().tasks.map((task) => task.position)) + 1024,
      subtasks: data.subtasks ?? [],
    };
    return get().commit({
      projects: get().projects,
      tasks: [...get().tasks, newTask],
    });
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
