import { toast } from "sonner";
import { create } from "zustand";
import {
  fetchWorkspace,
  queryClient,
  request,
  saveWorkspace,
} from "./lib/query";
import { reorderVisibleTasks } from "./lib/task-order";
import {
  workspaceSchema,
  type Project,
  type Task,
  type User,
  type View,
  type Workspace,
} from "./types";
const empty: Workspace = { tasks: [], projects: [] };
export const api = request;
type Store = Workspace & {
  user: User | null;
  mode: "loading" | "auth" | "demo" | "account";
  view: View;
  revision: number;
  busy: boolean;
  syncError: string | null;
  setView: (view: View) => void;
  boot: () => Promise<void>;
  demo: () => Promise<void>;
  sidebarCollapsed: boolean;
  layout: "list" | "board";
  preferencesBusy: boolean;
  savePreferences: (
    patch: Partial<{ sidebarCollapsed: boolean; layout: "list" | "board" }>,
  ) => Promise<void>;
  login: (email: string, password: string, register: boolean) => Promise<void>;
  logout: () => Promise<void>;
  reload: () => Promise<void>;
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
export const useStore = create<Store>((set, get) => ({
  ...empty,
  user: null,
  sidebarCollapsed: false,
  layout: "list",
  preferencesBusy: false,
  mode: "loading",
  view: "inbox",
  revision: 0,
  busy: false,
  syncError: null,
  setView: (view) => set({ view }),
  boot: async () => {
    try {
      const { user } = await queryClient.fetchQuery({
        queryKey: ["session"],
        queryFn: () => api("/me"),
        staleTime: 0,
      });
      const data = await fetchWorkspace();
      set({
        ...workspaceSchema.parse(data.workspace),
        ...data.preferences,
        user: user.isDemo ? null : user,
        revision: data.revision,
        mode: user.isDemo ? "demo" : "account",
      });
    } catch {
      set({ mode: "auth" });
    }
  },
  demo: async () => {
    let workspace: Workspace | undefined;
    // One-time import for existing browser demos. The database owns all new saves.
    try {
      const saved = localStorage.getItem("thread-demo");
      if (saved) workspace = workspaceSchema.parse(JSON.parse(saved));
    } catch {
      /* Invalid browser data is not imported. */
    }
    await api("/demo", { method: "POST", body: JSON.stringify({ workspace }) });
    queryClient.clear();
    const data = await fetchWorkspace();
    set({
      ...workspaceSchema.parse(data.workspace),
      ...data.preferences,
      revision: data.revision,
      mode: "demo",
      user: null,
      view: "inbox",
      syncError: null,
    });
    try {
      localStorage.removeItem("thread-demo");
    } catch {
      /* Storage may be disabled. */
    }
  },
  savePreferences: async (patch) => {
    if (get().preferencesBusy) return;
    const previous = {
      sidebarCollapsed: get().sidebarCollapsed,
      layout: get().layout,
    };
    set({ ...patch, preferencesBusy: true });
    try {
      await api("/preferences", {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
    } catch (error) {
      set(previous);
      toast.error(
        error instanceof Error ? error.message : "Unable to save preferences.",
      );
    } finally {
      set({ preferencesBusy: false });
    }
  },
  login: async (email, password, register) => {
    const { user } = await api(`/auth/${register ? "register" : "login"}`, {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    const data = await fetchWorkspace();
    set({
      ...workspaceSchema.parse(data.workspace),
      ...data.preferences,
      revision: data.revision,
      user,
      mode: "account",
      view: "inbox",
      syncError: null,
    });
  },
  logout: async () => {
    if (get().busy) return;
    if (get().mode === "account" || get().mode === "demo")
      await api("/logout", { method: "POST", body: "{}" });
    queryClient.clear();
    set({
      ...empty,
      sidebarCollapsed: false,
      layout: "list",
      user: null,
      mode: "auth",
      syncError: null,
    });
  },
  reload: async () => {
    if (get().busy) return;
    const data = await fetchWorkspace();
    set({
      ...workspaceSchema.parse(data.workspace),
      ...data.preferences,
      revision: data.revision,
      syncError: null,
    });
  },
  commit: async (next) => {
    if (get().busy) {
      toast.info("One moment—your last change is still saving.");
      return false;
    }
    const previous = { tasks: get().tasks, projects: get().projects };
    set({ ...next, busy: true, syncError: null });
    try {
      const data = await saveWorkspace(next, get().revision);
      set({ revision: data.revision });
      set({ busy: false });
      return true;
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to save.";
      set({ ...previous, busy: false, syncError: message });
      toast.error(message);
      return false;
    }
  },
  addTask: async (data) =>
    get().commit({
      projects: get().projects,
      tasks: [
        ...get().tasks,
        {
          id: crypto.randomUUID(),
          notes: "",
          projectId: null,
          done: false,
          createdAt: Date.now(),
          completedAt: null,
          subtasks: [],
          ...data,
          title: data.title.trim(),
        },
      ],
    }),
  updateTask: async (id, patch) =>
    get().commit({
      projects: get().projects,
      tasks: get().tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    }),
  reorderTasks: async (visibleIds, activeId, overId) =>
    get().commit({
      projects: get().projects,
      tasks: reorderVisibleTasks(get().tasks, visibleIds, activeId, overId),
    }),
  removeTask: async (id) =>
    get().commit({
      projects: get().projects,
      tasks: get().tasks.filter((t) => t.id !== id),
    }),
  saveProject: async (project) =>
    get().commit({
      tasks: get().tasks,
      projects: get().projects.some((p) => p.id === project.id)
        ? get().projects.map((p) => (p.id === project.id ? project : p))
        : [...get().projects, project],
    }),
  removeProject: async (id) =>
    get().commit({
      projects: get().projects.filter((p) => p.id !== id),
      tasks: get().tasks.map((t) =>
        t.projectId === id ? { ...t, projectId: null } : t,
      ),
    }),
}));
