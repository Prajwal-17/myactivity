import { toast } from 'sonner';
import { authClient } from '@/lib/auth-client';
import { create } from 'zustand';
import {
  fetchResources,
  fetchSession,
  queryClient,
  request,
} from './lib/query';
import { reorderVisibleTasks } from './lib/task-order';
import type {
  Project,
  Task,
  TaskResource,
  TaskSubtask,
  User,
  View,
  Workspace,
  WeeklyGoal,
} from './types';

const empty: Workspace = { tasks: [], projects: [] };
export const api = request;

type TaskWrite = Omit<TaskResource, 'createdAt' | 'updatedAt'>;
type ProjectWrite = Required<Pick<Project, 'id' | 'name' | 'color'>> & {
  archived: boolean;
  position: number;
};

type Store = Workspace & {
  weeklyGoals: WeeklyGoal[];
  saveWeeklyGoal: (weekStart: string, title: string) => Promise<boolean>;
  duplicateTask: (id: string, projectId: string | null) => Promise<boolean>;
  user: User | null;
  mode: 'loading' | 'auth' | 'account' | 'error';
  bootError: string | null;
  view: View;
  busy: boolean;
  setView: (view: View) => void;
  boot: () => Promise<void>;
  logout: () => Promise<void>;
  commit: (next: Workspace) => Promise<boolean>;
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

function timestamp(value: string | null) {
  if (!value) return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function taskView(record: TaskResource): Task {
  const completedAt = timestamp(record.completedAt);
  const createdAt = Date.parse(record.createdAt);
  return {
    ...record,
    createdAt: Number.isFinite(createdAt) ? createdAt : Date.now(),
    completedAt,
    done: completedAt !== null,
    subtasks: [],
  };
}

function asSubtask(task: Task): TaskSubtask {
  return {
    id: task.id,
    title: task.title,
    done: task.done,
    notes: task.notes,
    aiAgent: task.aiAgent,
    cancelledAt: task.cancelledAt,
    cancellationReason: task.cancellationReason,
    goalWeek: task.goalWeek,
    projectId: task.projectId,
    parentId: task.parentId,
    date: task.date,
    time: task.time,
    completedAt: task.completedAt,
    createdAt: task.createdAt,
    position: task.position,
  };
}

function nestTasks(records: TaskResource[]): Task[] {
  const rows = records.map(taskView);
  const byId = new Map(rows.map((task) => [task.id, task]));
  const roots: Task[] = [];
  for (const task of rows) {
    if (task.parentId) {
      const parent = byId.get(task.parentId);
      if (parent) parent.subtasks.push(asSubtask(task));
      else roots.push(task);
    } else {
      roots.push(task);
    }
  }
  roots.sort((a, b) => a.position - b.position);
  for (const root of roots)
    root.subtasks.sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  return roots;
}

function taskWrite(
  task: Task | TaskSubtask,
  parentId: string | null,
  projectId: string | null,
  position: number,
): TaskWrite {
  const done = task.done;
  const completedAt = done
    ? task.completedAt
      ? new Date(task.completedAt).toISOString()
      : new Date().toISOString()
    : null;
  return {
    id: task.id,
    title: task.title.trim(),
    notes: task.notes ?? '',
    projectId,
    parentId,
    date: task.date ?? null,
    time: task.date ? (task.time ?? null) : null,
    completedAt,
    aiAgent: task.aiAgent ?? false,
    cancelledAt: task.cancelledAt ?? null,
    cancellationReason: task.cancellationReason ?? '',
    goalWeek: task.goalWeek ?? null,
    position,
  };
}

function flattenedTasks(tasks: Task[]): TaskWrite[] {
  return tasks.flatMap((task, position) => [
    taskWrite(task, null, task.projectId, position),
    ...task.subtasks.map((subtask, childPosition) =>
      taskWrite(subtask, task.id, task.projectId, childPosition),
    ),
  ]);
}

function projectWrite(project: Project, position: number): ProjectWrite {
  return {
    id: project.id,
    name: project.name.trim(),
    color: project.color,
    archived: project.archived ?? false,
    position,
  };
}

function sameValue(left: unknown, right: unknown) {
  return JSON.stringify(left) === JSON.stringify(right);
}

async function persistChanges(previous: Workspace, next: Workspace) {
  const previousProjects = new Map(
    previous.projects.map((project, position) => [
      project.id,
      projectWrite(project, position),
    ]),
  );
  const nextProjects = next.projects.map(projectWrite);

  for (const [position, project] of next.projects.entries()) {
    const nextValue = nextProjects[position];
    const previousValue = previousProjects.get(project.id);
    if (!previousValue) {
      await request('/projects', {
        method: 'POST',
        body: JSON.stringify(nextValue),
      });
    } else if (!sameValue(previousValue, nextValue)) {
      const { id, ...patch } = nextValue;
      await request('/projects/' + encodeURIComponent(id), {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
    }
  }

  const previousTasks = new Map(
    flattenedTasks(previous.tasks).map((task) => [task.id, task]),
  );
  const nextTasks = flattenedTasks(next.tasks);
  const nextById = new Map(nextTasks.map((task) => [task.id, task]));

  for (const task of nextTasks) {
    const previousValue = previousTasks.get(task.id);
    if (!previousValue) {
      await request('/tasks', {
        method: 'POST',
        body: JSON.stringify(task),
      });
    } else if (!sameValue(previousValue, task)) {
      const { id, ...patch } = task;
      await request('/tasks/' + encodeURIComponent(id), {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
    }
  }

  for (const [id, previousTask] of previousTasks) {
    if (nextById.has(id)) continue;
    if (previousTask.parentId && !nextById.has(previousTask.parentId)) continue;
    await request('/tasks/' + encodeURIComponent(id), { method: 'DELETE' });
  }

  const nextProjectIds = new Set(next.projects.map((project) => project.id));
  for (const project of previous.projects)
    if (!nextProjectIds.has(project.id))
      await request('/projects/' + encodeURIComponent(project.id), {
        method: 'DELETE',
      });
}

export const useStore = create<Store>((set, get) => ({
  ...empty,
  weeklyGoals: [],
  user: null,
  mode: 'auth',
  bootError: null,
  view: 'inbox',
  busy: false,
  setView: (view) => set({ view }),
  boot: async () => {
    set({ bootError: null });
    try {
      const session = await fetchSession();
      set({ user: session.user, mode: 'loading' });
      const resources = await fetchResources();
      set({
        projects: resources.projects,
        tasks: nestTasks(resources.tasks),
        weeklyGoals: resources.weeklyGoals,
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
        set({
          ...empty,
          weeklyGoals: [],
          user: null,
          mode: 'auth',
          bootError: null,
        });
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
    if (get().busy) return;
    if (get().mode === 'account') await authClient.signOut();
    queryClient.clear();
    set({
      ...empty,
      weeklyGoals: [],
      user: null,
      mode: 'auth',
      bootError: null,
    });
  },
  commit: async (next) => {
    if (get().busy) {
      toast.info('One moment—your last change is still saving.');
      return false;
    }
    const previous = { projects: get().projects, tasks: get().tasks };
    set({ ...next, busy: true });
    try {
      await persistChanges(previous, next);
      set({ busy: false });
      return true;
    } catch (error) {
      set({ ...previous, busy: false });
      toast.error(
        error instanceof Error ? error.message : 'Unable to save your change.',
      );
      return false;
    }
  },
  saveWeeklyGoal: async (weekStart, title) => {
    if (get().busy) return false;
    set({ busy: true });
    try {
      const { goal } = await request<{ goal: WeeklyGoal }>('/weekly-goals', {
        method: 'PUT',
        body: JSON.stringify({ weekStart, title }),
      });
      set({
        weeklyGoals: [
          ...get().weeklyGoals.filter((item) => item.weekStart !== weekStart),
          goal,
        ],
        busy: false,
      });
      return true;
    } catch (error) {
      set({ busy: false });
      toast.error(
        error instanceof Error
          ? error.message
          : 'Unable to save your weekly goal.',
      );
      return false;
    }
  },
  duplicateTask: async (id, projectId) => {
    if (get().busy) return false;
    set({ busy: true });
    try {
      const result = await request<{ tasks: TaskResource[] }>(
        '/tasks/' + encodeURIComponent(id) + '/duplicate',
        {
          method: 'POST',
          body: JSON.stringify({ projectId }),
        },
      );
      set({ tasks: [...get().tasks, ...nestTasks(result.tasks)], busy: false });
      return true;
    } catch (error) {
      set({ busy: false });
      toast.error(
        error instanceof Error
          ? error.message
          : 'Unable to duplicate this task.',
      );
      return false;
    }
  },
  addTask: async (data) => {
    const newTask: Task = {
      id: crypto.randomUUID(),
      title: data.title.trim(),
      notes: data.notes ?? '',
      aiAgent: data.aiAgent ?? false,
      cancelledAt: data.cancelledAt ?? null,
      cancellationReason: data.cancellationReason ?? '',
      goalWeek: data.goalWeek ?? null,
      projectId: data.projectId ?? null,
      parentId: null,
      done: data.done ?? false,
      date: data.date ?? null,
      time: data.date ? (data.time ?? null) : null,
      createdAt: data.createdAt ?? Date.now(),
      completedAt: data.done ? (data.completedAt ?? Date.now()) : null,
      position: data.position ?? get().tasks.length,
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
    get().commit({
      projects: get().projects,
      tasks: reorderVisibleTasks(get().tasks, visibleIds, activeId, overId),
    }),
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
