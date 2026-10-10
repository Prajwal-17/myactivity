import type { Project, Task, TaskSubtask, Workspace } from '../types';

type Row = Omit<Task, 'subtasks'>;
type Edit<T> = { id: string; before?: T; after?: T; patch?: Partial<T> };
export type WorkspaceChange = {
  tasks: Edit<Row>[];
  projects: Edit<Project>[];
};

const equal = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);

/** Keep saved positions on ordinary edits/deletes. Only ordering changes need ranks. */
function ranked<T extends { id: string; position?: number }>(
  before: T[],
  after: T[],
  movedId?: string,
): T[] {
  if (
    equal(
      before.map((x) => x.id),
      after.map((x) => x.id),
    )
  )
    return after;
  const old = new Map(before.map((x) => [x.id, x]));
  const remaining = new Set(after.map((x) => x.id));
  const oldOrder = before.filter((x) => remaining.has(x.id)).map((x) => x.id);
  const newOrder = after.filter((x) => old.has(x.id)).map((x) => x.id);
  if (equal(oldOrder, newOrder) && after.every((x) => old.has(x.id)))
    return after.map((row) => ({
      ...row,
      position: old.get(row.id)!.position,
    }));
  // A drag removes/inserts one row. Keep every other rank, including hidden
  // tasks and legacy duplicate ranks, instead of shifting the entire interval.
  const firstMismatch = after.findIndex((row, i) => row.id !== before[i]?.id);
  const candidates = [
    ...new Set([
      movedId,
      ...after.filter((row) => !old.has(row.id)).map((row) => row.id),
      before[firstMismatch]?.id,
      after[firstMismatch]?.id,
    ]),
  ].filter((id): id is string => id !== undefined);
  for (const id of candidates) {
    if (
      !equal(
        before.filter((row) => row.id !== id).map((row) => row.id),
        after.filter((row) => row.id !== id).map((row) => row.id),
      )
    )
      continue;
    const index = after.findIndex((row) => row.id === id);
    if (index < 0) continue;
    // Expand only the destination's tied/exhausted gap if floating-point
    // precision cannot represent a rank between its neighbours.
    for (let radius = 0; radius < after.length; radius++) {
      for (const [begin, end] of [
        [index, index + radius],
        [index - radius, index],
      ]) {
        if (begin < 0 || end >= after.length) continue;
        const left = begin > 0 ? (after[begin - 1].position ?? 0) : undefined;
        const right =
          end + 1 < after.length ? (after[end + 1].position ?? 0) : undefined;
        const count = end - begin + 1;
        const start =
          left ?? (right === undefined ? -1024 : right - 1024 * (count + 1));
        const finish = right ?? start + 1024 * (count + 1);
        const step = (finish - start) / (count + 1);
        if (!(step > 0)) continue;
        const positions = Array.from(
          { length: count },
          (_, i) => start + step * (i + 1),
        );
        if (
          positions.every(
            (value, i) =>
              Number.isFinite(value) &&
              value > (i ? positions[i - 1] : start) &&
              value < finish,
          )
        ) {
          return after.map((row, i) =>
            i >= begin && i <= end
              ? { ...row, position: positions[i - begin] }
              : row,
          );
        }
      }
    }
  }
  const anchors = after.filter((x) => old.has(x.id));
  if (
    after.length === before.length &&
    after.every((x) => old.has(x.id)) &&
    before.every(
      (x, i) => i === 0 || (x.position ?? 0) > (before[i - 1].position ?? 0),
    )
  )
    return after.map((row, i) => ({ ...row, position: before[i].position }));
  if (
    !equal(oldOrder, newOrder) ||
    anchors.some(
      (x, i) =>
        i > 0 &&
        (old.get(x.id)!.position ?? 0) <=
          (old.get(anchors[i - 1].id)!.position ?? 0),
    )
  )
    return after.map((x, i) => ({ ...x, position: i * 1024 }));
  let previous = -1024;
  return after.map((row, i) => {
    const existing = old.get(row.id);
    if (existing) {
      previous = existing.position ?? 0;
      return { ...row, position: previous };
    }
    const nextIndex = after.findIndex((x, j) => j > i && old.has(x.id));
    const end =
      nextIndex < 0
        ? previous + 1024
        : (old.get(after[nextIndex].id)!.position ?? 0);
    const position =
      previous + (end - previous) / (nextIndex < 0 ? 1 : nextIndex - i + 1);
    previous = position;
    return { ...row, position };
  });
}

export function normalizeOrder(
  before: Workspace,
  next: Workspace,
  movedId?: string,
): Workspace {
  const old = new Map(before.tasks.map((task) => [task.id, task]));
  return {
    projects: ranked(before.projects, next.projects),
    tasks: ranked(before.tasks, next.tasks, movedId).map((task) => ({
      ...task,
      completedAt: task.done ? (task.completedAt ?? Date.now()) : null,
      subtasks: ranked(
        old.get(task.id)?.subtasks ?? [],
        task.subtasks,
        movedId,
      ).map((child) => ({
        ...child,
        completedAt: child.done ? (child.completedAt ?? Date.now()) : null,
      })),
    })),
  };
}

function rows(tasks: Task[]): Row[] {
  return tasks.flatMap(({ subtasks, ...task }) => [
    { ...task, parentId: null },
    ...subtasks.map(
      (child): Row => ({
        id: child.id,
        title: child.title,
        done: child.done,
        notes: child.notes ?? '',
        projectId: task.projectId,
        parentId: task.id,
        date: child.date ?? null,
        time: child.date ? (child.time ?? null) : null,
        completedAt: child.done ? (child.completedAt ?? task.createdAt) : null,
        createdAt: child.createdAt ?? task.createdAt,
        position: child.position ?? 0,
      }),
    ),
  ]);
}

function edits<T extends { id: string }>(before: T[], after: T[]): Edit<T>[] {
  const old = new Map(before.map((row) => [row.id, row]));
  const current = new Set(after.map((row) => row.id));
  return [
    ...after.flatMap((row) => {
      const previous = old.get(row.id);
      if (!previous) return [{ id: row.id, after: row }];
      const patch = Object.fromEntries(
        Object.entries(row).filter(
          ([key, value]) => !equal(previous[key as keyof T], value),
        ),
      ) as Partial<T>;
      return Object.keys(patch).length
        ? [{ id: row.id, before: previous, after: row, patch }]
        : [];
    }),
    ...before
      .filter((row) => !current.has(row.id))
      .map((row) => ({ id: row.id, before: row })),
  ];
}

export function workspaceChange(
  before: Workspace,
  next: Workspace,
): WorkspaceChange {
  return {
    tasks: edits(rows(before.tasks), rows(next.tasks)),
    projects: edits(before.projects, next.projects),
  };
}

function apply<T extends { id: string }>(
  current: T[],
  changes: Edit<T>[],
): T[] {
  const result = new Map(current.map((row) => [row.id, row]));
  for (const change of changes) {
    if (!change.after) result.delete(change.id);
    else if (!change.before) result.set(change.id, change.after);
    else if (result.has(change.id))
      result.set(change.id, { ...result.get(change.id)!, ...change.patch });
  }
  return [...result.values()];
}

/** Rebase sparse edits, rather than restoring a stale snapshot of the entire app. */
type Model = { tasks: Row[]; projects: Project[] };
const model = (workspace: Workspace): Model => ({
  tasks: rows(workspace.tasks),
  projects: workspace.projects,
});

function applyModel(current: Model, change: WorkspaceChange): Model {
  let tasks = current.tasks;
  // Mirror the API's cascading relationship writes, including partial success.
  for (const edit of change.tasks) {
    if (
      edit.before?.parentId === null &&
      (!edit.after ||
        (edit.patch && ('parentId' in edit.patch || 'projectId' in edit.patch)))
    )
      tasks = tasks.flatMap((row) => {
        if (row.parentId !== edit.id) return [row];
        if (!edit.after) return [];
        return [
          {
            ...row,
            parentId: edit.after.parentId ?? edit.id,
            projectId: edit.after.projectId,
          },
        ];
      });
  }
  for (const edit of change.projects)
    if (!edit.after)
      tasks = tasks.map((row) =>
        row.projectId === edit.id ? { ...row, projectId: null } : row,
      );
  return {
    tasks: apply(tasks, change.tasks),
    projects: apply(current.projects, change.projects),
  };
}

function workspace(current: Model): Workspace {
  const flat = [...current.tasks].sort((a, b) => a.position - b.position);
  const roots = flat
    .filter((row) => !row.parentId)
    .map((row) => ({ ...row, subtasks: [] as TaskSubtask[] }));
  const parents = new Map(roots.map((row) => [row.id, row]));
  for (const row of flat)
    if (row.parentId) parents.get(row.parentId)?.subtasks.push(row);
  return {
    tasks: roots,
    projects: [...current.projects].sort(
      (a, b) => (a.position ?? 0) - (b.position ?? 0),
    ),
  };
}

function sameFields(a: object, b: object, except?: string) {
  const left = Object.entries(a).filter(([key]) => key !== except);
  const right = Object.entries(b).filter(([key]) => key !== except);
  return (
    left.length === right.length &&
    left.every(([key, value]) =>
      Object.is(value, (b as Record<string, unknown>)[key]),
    )
  );
}

/** Save acknowledgements must not invalidate unchanged task trees. */
function reuseWorkspace(previous: Workspace, next: Workspace): Workspace {
  const oldTasks = new Map(previous.tasks.map((task) => [task.id, task]));
  const tasks = next.tasks.map((task) => {
    const old = oldTasks.get(task.id);
    if (!old) return task;
    const oldChildren = new Map(old.subtasks.map((child) => [child.id, child]));
    const subtasks = task.subtasks.map((child) => {
      const before = oldChildren.get(child.id);
      return before && sameFields(before, child) ? before : child;
    });
    const sameChildren =
      subtasks.length === old.subtasks.length &&
      subtasks.every((child, index) => child === old.subtasks[index]);
    if (sameChildren && sameFields(old, task, 'subtasks')) return old;
    return { ...task, subtasks: sameChildren ? old.subtasks : subtasks };
  });
  const oldProjects = new Map(
    previous.projects.map((project) => [project.id, project]),
  );
  const projects = next.projects.map((project) => {
    const old = oldProjects.get(project.id);
    return old && sameFields(old, project) ? old : project;
  });
  return {
    tasks:
      tasks.length === previous.tasks.length &&
      tasks.every((task, i) => task === previous.tasks[i])
        ? previous.tasks
        : tasks,
    projects:
      projects.length === previous.projects.length &&
      projects.every((project, i) => project === previous.projects[i])
        ? previous.projects
        : projects,
  };
}

export function applyWorkspaceChange(
  current: Workspace,
  change: WorkspaceChange,
): Workspace {
  return workspace(applyModel(model(current), change));
}

function keys(change: WorkspaceChange) {
  const writes = new Set([
    ...change.tasks.map((x) => 'task:' + x.id),
    ...change.projects.map((x) => 'project:' + x.id),
  ]);
  const reads = new Set<string>();
  for (const task of change.tasks)
    for (const row of [task.before, task.after]) {
      if (row?.parentId) reads.add('task:' + row.parentId);
      if (row?.projectId) reads.add('project:' + row.projectId);
    }
  return { writes, reads };
}

function conflicts(a: ReturnType<typeof keys>, b: ReturnType<typeof keys>) {
  return (
    [...a.writes].some((key) => b.writes.has(key) || b.reads.has(key)) ||
    [...b.writes].some((key) => a.reads.has(key))
  );
}

type Pending = {
  change: WorkspaceChange;
  remaining: WorkspaceChange;
  keys: ReturnType<typeof keys>;
  running: boolean;
  resolve: (saved: boolean) => void;
};

export type SyncWriter = (
  change: WorkspaceChange,
  saved: (part: WorkspaceChange) => void,
) => Promise<void>;

/** Independent resources save concurrently; related edits retain their click order. */
export class WorkspaceSync {
  private confirmed: Model;
  private rendered: Workspace;
  private pending: Pending[] = [];
  constructor(
    initial: Workspace,
    private write: SyncWriter,
    private publish: (workspace: Workspace, count: number) => void,
    private failed: (error: unknown, remaining: WorkspaceChange) => void,
  ) {
    this.confirmed = model(initial);
    this.rendered = initial;
  }

  enqueue(change: WorkspaceChange): Promise<boolean> {
    if (!change.tasks.length && !change.projects.length)
      return Promise.resolve(true);
    const promise = new Promise<boolean>((resolve) =>
      this.pending.push({
        change,
        remaining: change,
        keys: keys(change),
        running: false,
        resolve,
      }),
    );
    this.render();
    this.pump();
    return promise;
  }

  private render() {
    this.rendered = reuseWorkspace(
      this.rendered,
      workspace(
        this.pending.reduce(
          (current, item) => applyModel(current, item.change),
          this.confirmed,
        ),
      ),
    );
    this.publish(this.rendered, this.pending.length);
  }

  private pump() {
    let active = this.pending.filter((item) => item.running).length;
    for (const [index, item] of this.pending.entries()) {
      if (active >= 4) break;
      if (
        item.running ||
        this.pending
          .slice(0, index)
          .some((earlier) => conflicts(earlier.keys, item.keys))
      )
        continue;
      item.running = true;
      active++;
      void this.run(item);
    }
  }

  private async run(item: Pending) {
    let success = false;
    try {
      await this.write(item.change, (part) => {
        this.confirmed = applyModel(this.confirmed, part);
        item.remaining = {
          tasks: item.remaining.tasks.filter(
            (x) => !part.tasks.some((y) => y.id === x.id),
          ),
          projects: item.remaining.projects.filter(
            (x) => !part.projects.some((y) => y.id === x.id),
          ),
        };
      });
      success = true;
    } catch (error) {
      this.failed(error, item.remaining);
    } finally {
      this.pending = this.pending.filter((entry) => entry !== item);
      this.render();
      item.resolve(success);
      this.pump();
    }
  }
}
