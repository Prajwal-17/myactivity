import type { Project } from '@myactivity/shared/domain';

export type ProjectField = 'name' | 'description';
type Fields = Partial<Record<ProjectField, string>>;
type Workspace = {
  user: { id: string } | null;
  mode: string;
  projects: Project[];
  saveProject: (project: Project) => Promise<boolean>;
};
type Listener = {
  onError: (message: string | null) => void;
  onCreated: (id: string) => void;
};

export function createProjectAutosave({
  project,
  accountId,
  getWorkspace,
  onError = () => {},
  onCreated = () => {},
}: {
  project?: Project;
  accountId?: string;
  getWorkspace: () => Workspace;
  onError?: Listener['onError'];
  onCreated?: Listener['onCreated'];
}) {
  const id = project?.id ?? crypto.randomUUID();
  const pending: Fields = {};
  let exists = Boolean(project);
  let created = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let writing: Promise<void> | undefined;
  let listener = { onError, onCreated };

  async function write() {
    while (Object.keys(pending).length) {
      const store = getWorkspace();
      if (
        !accountId ||
        store.mode !== 'account' ||
        store.user?.id !== accountId
      )
        return;
      const current = store.projects.find((item) => item.id === id);
      // A deleted project must never be recreated by a delayed edit.
      if (exists && !current) return;
      const fields = { ...pending };
      const next: Project = {
        ...(current ?? { id, color: 'blue' }),
        name: (fields.name ?? current?.name ?? '').trim(),
        description: (fields.description ?? current?.description ?? '').trim(),
      };
      if (!next.name) {
        listener.onError('Add a project name to save.');
        return;
      }
      listener.onError(null);
      try {
        if (
          (!current ||
            next.name !== current.name ||
            next.description !== (current.description ?? '')) &&
          !(await store.saveProject(next))
        ) {
          listener.onError('Couldn’t save on this device.');
          return;
        }
      } catch {
        listener.onError('Couldn’t save on this device.');
        return;
      }
      if (!exists) created = true;
      exists = true;
      for (const field of ['name', 'description'] as const) {
        if (pending[field] === fields[field]) delete pending[field];
      }
    }
    if (created && getWorkspace().user?.id === accountId) {
      created = false;
      listener.onCreated(id);
    }
  }

  function flush() {
    clearTimeout(timer);
    const next = (writing ?? Promise.resolve()).then(write).finally(() => {
      if (writing === next) writing = undefined;
    });
    writing = next;
    return next;
  }

  return {
    id,
    subscribe(next: Listener) {
      listener = next;
      return () => {
        listener = { onError, onCreated };
      };
    },
    update(field: ProjectField, value: string) {
      pending[field] = value;
      clearTimeout(timer);
      timer = setTimeout(() => void flush(), 500);
    },
    hasPending(field: ProjectField) {
      return pending[field] !== undefined;
    },
    flush,
  };
}
