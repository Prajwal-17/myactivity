import type { Database } from '@/db';
import { and, asc, desc, eq, gt, inArray, max, or } from 'drizzle-orm';
import {
  attachments,
  projects,
  tasks,
  weeklyNotes,
  workspaceChanges,
} from '@/db/schema';
import type { TaskResource, WeeklyNote } from '@myactivity/shared/domain';
import {
  canonicalInstantOrNull,
  normalizeSchedule,
} from '@myactivity/shared/domain';
import { ApiError } from './http';
import { listNotes } from './notes';
import type { Note } from '@myactivity/shared/domain';

export type ProjectResource = {
  id: string;
  name: string;
  color: string;
  archived: boolean;
  position: number;
  createdAt: string;
  updatedAt: string;
};

type AttachmentResource = {
  id: string;
  fileName: string;
  contentType: string;
  size: number;
  createdAt: string;
};

export type AttachmentRecord = AttachmentResource & { objectKey: string };

type ChangeEntity = 'task' | 'project' | 'attachment';

/** Appends change-log entries so other devices can catch up incrementally.
 *  Entries are pointers, not payloads: the delta endpoint re-reads the current
 *  row state, so logging must happen whenever a mutation commits, even when
 *  the caller already returns the saved row. */
export async function recordChanges(
  db: Database,
  userId: string,
  entries: { entity: ChangeEntity; rowId: string }[],
) {
  if (!entries.length) return;
  await db.insert(workspaceChanges).values(
    entries.map((entry) => ({
      userId,
      entity: entry.entity,
      rowId: entry.rowId,
    })),
  );
}

/** The API serializes every stored instant canonically (`…Z`): historical rows
 *  can hold compatible older forms (SQLite space-separated UTC, explicit
 *  offsets) that strict parsers on any client — old mobile binaries included —
 *  would reject. Unparseable text is passed through untouched so nothing is
 *  silently rewritten; the shared read schemas still guard that case. */
function instant(value: string): string {
  return canonicalInstantOrNull(value) ?? value;
}

function instantNullable(value: string | null): string | null {
  return value === null ? null : instant(value);
}

function canonicalTaskRow(task: TaskResource): TaskResource {
  return {
    ...task,
    completedAt: instantNullable(task.completedAt),
    createdAt: instant(task.createdAt),
    updatedAt: instant(task.updatedAt),
  };
}

function canonicalProjectRow(project: ProjectResource): ProjectResource {
  return {
    ...project,
    createdAt: instant(project.createdAt),
    updatedAt: instant(project.updatedAt),
  };
}

function canonicalAttachmentRow<T extends AttachmentResource>(
  attachment: T,
): T {
  return { ...attachment, createdAt: instant(attachment.createdAt) };
}

const taskSelection = {
  id: tasks.id,
  title: tasks.title,
  notes: tasks.notes,
  projectId: tasks.projectId,
  parentId: tasks.parentId,
  date: tasks.dueDate,
  time: tasks.dueTime,
  end_time: tasks.endTime,
  dayPart: tasks.dayPart,
  completedAt: tasks.completedAt,
  position: tasks.position,
  createdAt: tasks.createdAt,
  updatedAt: tasks.updatedAt,
};

const projectSelection = {
  id: projects.id,
  name: projects.name,
  color: projects.color,
  archived: projects.archived,
  position: projects.position,
  createdAt: projects.createdAt,
  updatedAt: projects.updatedAt,
};

export async function findTask(
  db: Database,
  userId: string,
  taskId: string,
): Promise<TaskResource | null> {
  const row = await db
    .select(taskSelection)
    .from(tasks)
    .where(and(eq(tasks.userId, userId), eq(tasks.id, taskId)))
    .get();
  return row ? canonicalTaskRow(row) : null;
}

export async function listTaskAttachments(
  db: Database,
  userId: string,
  taskId: string,
) {
  const rows = await db
    .select({
      id: attachments.id,
      fileName: attachments.fileName,
      contentType: attachments.contentType,
      size: attachments.size,
      createdAt: attachments.createdAt,
    })
    .from(attachments)
    .where(and(eq(attachments.userId, userId), eq(attachments.taskId, taskId)))
    .orderBy(asc(attachments.createdAt), asc(attachments.id));
  return rows.map(canonicalAttachmentRow);
}

export async function findAttachment(
  db: Database,
  userId: string,
  id: string,
): Promise<AttachmentRecord | null> {
  const row = await db
    .select({
      id: attachments.id,
      objectKey: attachments.objectKey,
      fileName: attachments.fileName,
      contentType: attachments.contentType,
      size: attachments.size,
      createdAt: attachments.createdAt,
    })
    .from(attachments)
    .where(and(eq(attachments.userId, userId), eq(attachments.id, id)))
    .get();
  return row ? canonicalAttachmentRow(row) : null;
}

export async function createAttachment(
  db: Database,
  userId: string,
  taskId: string,
  attachment: AttachmentRecord,
) {
  await db.insert(attachments).values({
    id: attachment.id,
    userId,
    taskId,
    objectKey: attachment.objectKey,
    fileName: attachment.fileName,
    contentType: attachment.contentType,
    size: attachment.size,
    createdAt: attachment.createdAt,
  });
  await recordChanges(db, userId, [{ entity: 'attachment', rowId: taskId }]);
  return attachment;
}

export async function deleteAttachment(
  db: Database,
  userId: string,
  id: string,
) {
  const row = await db
    .select({ taskId: attachments.taskId })
    .from(attachments)
    .where(and(eq(attachments.userId, userId), eq(attachments.id, id)))
    .get();
  const result = await db
    .delete(attachments)
    .where(and(eq(attachments.userId, userId), eq(attachments.id, id)))
    .run();
  if (result.meta.changes !== 1) return false;
  if (row)
    await recordChanges(db, userId, [
      { entity: 'attachment', rowId: row.taskId },
    ]);
  return true;
}

export async function listTasks(
  db: Database,
  userId: string,
  projectId: string | null,
) {
  if (projectId && !(await findProject(db, userId, projectId)))
    throw new ApiError(404, 'Project not found.');

  const where = projectId
    ? and(eq(tasks.userId, userId), eq(tasks.projectId, projectId))
    : eq(tasks.userId, userId);

  const rows = await db
    .select(taskSelection)
    .from(tasks)
    .where(where)
    .orderBy(asc(tasks.parentId), asc(tasks.position), asc(tasks.createdAt));
  return rows.map(canonicalTaskRow);
}

export async function createTask(
  db: Database,
  userId: string,
  task: Omit<TaskResource, 'createdAt' | 'updatedAt'>,
) {
  await validateTaskRelations(db, userId, task);
  const schedule = normalizeSchedule(task);
  const now = nowIso();
  await db.insert(tasks).values({
    id: task.id,
    userId,
    projectId: task.projectId,
    parentId: task.parentId,
    title: task.title,
    notes: task.notes,
    dueDate: schedule.date,
    dueTime: schedule.time,
    endTime: schedule.end_time,
    dayPart: schedule.dayPart,
    completedAt: task.completedAt,
    position: task.position,
    createdAt: now,
    updatedAt: now,
  });
  const saved = await findTask(db, userId, task.id);
  if (!saved) throw new ApiError(500, 'Task could not be saved.');
  await recordChanges(db, userId, [{ entity: 'task', rowId: task.id }]);
  return saved;
}

export async function updateTask(
  db: Database,
  userId: string,
  id: string,
  task: Omit<TaskResource, 'id' | 'createdAt' | 'updatedAt'>,
  options: { current?: TaskResource; fields?: string[] } = {},
) {
  const current = options.current ?? (await findTask(db, userId, id));
  if (!current) return null;
  if (
    current.parentId !== task.parentId ||
    current.projectId !== task.projectId
  )
    await validateTaskRelations(db, userId, { id, ...task });

  const now = nowIso();
  const shouldUpdate = (field: string) =>
    !options.fields || options.fields.includes(field);
  const schedule = normalizeSchedule({
    ...task,
    end_time: task.end_time ?? null,
  });
  const fields: Partial<typeof tasks.$inferInsert> = { updatedAt: now };
  if (shouldUpdate('projectId')) fields.projectId = task.projectId;
  if (shouldUpdate('parentId')) fields.parentId = task.parentId;
  if (shouldUpdate('title')) fields.title = task.title;
  if (shouldUpdate('notes')) fields.notes = task.notes;
  if (shouldUpdate('date')) fields.dueDate = schedule.date;
  if (shouldUpdate('dayPart') || (shouldUpdate('date') && !schedule.date))
    fields.dayPart = schedule.dayPart ?? null;
  if (shouldUpdate('time')) fields.dueTime = schedule.time;
  if (shouldUpdate('end_time')) fields.endTime = schedule.end_time;
  // A partial schedule patch must carry the dependent columns along, or the
  // stored row would violate the pairing CHECKs (plans/05 §4.1).
  if (
    (shouldUpdate('date') || shouldUpdate('time')) &&
    !shouldUpdate('end_time')
  )
    fields.endTime = schedule.end_time;
  if (shouldUpdate('date') && !shouldUpdate('time') && schedule.date === null)
    fields.dueTime = null;
  if (shouldUpdate('completedAt')) fields.completedAt = task.completedAt;
  if (shouldUpdate('position')) fields.position = task.position;

  const update = db
    .update(tasks)
    .set(fields)
    .where(and(eq(tasks.userId, userId), eq(tasks.id, id)));

  if (current.parentId === null && task.parentId !== null) {
    const moveChildren = db
      .update(tasks)
      .set({
        projectId: task.projectId,
        parentId: task.parentId,
        updatedAt: now,
      })
      .where(and(eq(tasks.userId, userId), eq(tasks.parentId, id)));
    await db.batch([moveChildren, update]);
  } else if (
    current.parentId === null &&
    current.projectId !== task.projectId
  ) {
    const moveChildren = db
      .update(tasks)
      .set({ projectId: task.projectId, updatedAt: now })
      .where(and(eq(tasks.userId, userId), eq(tasks.parentId, id)));
    await db.batch([moveChildren, update]);
  } else {
    await update;
  }

  const saved = await findTask(db, userId, id);
  if (!saved) throw new ApiError(500, 'Task could not be saved.');
  await recordChanges(db, userId, [{ entity: 'task', rowId: id }]);
  return saved;
}

export async function deleteTask(db: Database, userId: string, id: string) {
  // D1 meta.changes also counts cascades; only the returned owner-scoped row
  // determines whether this resource existed.
  const result = await db
    .delete(tasks)
    .where(and(eq(tasks.userId, userId), eq(tasks.id, id)))
    .returning({ id: tasks.id })
    .get();
  if (!result) return false;
  return true;
}

export async function attachmentKeysForTaskTree(
  db: Database,
  userId: string,
  taskId: string,
) {
  const rows = await db
    .select({ objectKey: attachments.objectKey })
    .from(attachments)
    .innerJoin(tasks, eq(tasks.id, attachments.taskId))
    .where(
      and(
        eq(attachments.userId, userId),
        eq(tasks.userId, userId),
        or(eq(tasks.id, taskId), eq(tasks.parentId, taskId)),
      ),
    );
  return rows.map((row) => row.objectKey);
}

async function validateTaskRelations(
  db: Database,
  userId: string,
  task: Pick<TaskResource, 'id' | 'projectId' | 'parentId'>,
) {
  if (task.projectId && !(await findProject(db, userId, task.projectId)))
    throw new ApiError(400, 'Project not found.');
  if (!task.parentId) return;
  if (task.parentId === task.id)
    throw new ApiError(400, 'A task cannot be its own parent.');

  const parent = await db
    .select({
      id: tasks.id,
      parentId: tasks.parentId,
      projectId: tasks.projectId,
    })
    .from(tasks)
    .where(and(eq(tasks.userId, userId), eq(tasks.id, task.parentId)))
    .get();
  if (!parent || parent.parentId)
    throw new ApiError(400, 'Choose a top-level task as the parent.');
  if (parent.projectId !== task.projectId)
    throw new ApiError(400, 'A subtask must stay in its parent project.');
}

export async function findProject(
  db: Database,
  userId: string,
  projectId: string,
): Promise<ProjectResource | null> {
  const row = await db
    .select(projectSelection)
    .from(projects)
    .where(and(eq(projects.userId, userId), eq(projects.id, projectId)))
    .get();
  return row ? canonicalProjectRow(row) : null;
}

export async function listProjects(db: Database, userId: string) {
  const rows = await db
    .select(projectSelection)
    .from(projects)
    .where(eq(projects.userId, userId))
    .orderBy(asc(projects.position), asc(projects.createdAt));
  return rows.map(canonicalProjectRow);
}

export async function createProject(
  db: Database,
  userId: string,
  project: {
    id: string;
    name: string;
    color: string;
    archived?: boolean;
    position?: number;
  },
) {
  let position = project.position;
  if (position === undefined) {
    const maxPosition = await db
      .select({ position: max(projects.position) })
      .from(projects)
      .where(eq(projects.userId, userId))
      .get();
    position = (maxPosition?.position ?? -1) + 1;
  }
  const now = nowIso();
  await db.insert(projects).values({
    id: project.id,
    userId,
    name: project.name,
    color: project.color,
    archived: project.archived ?? false,
    position,
    createdAt: now,
    updatedAt: now,
  });
  const saved = await findProject(db, userId, project.id);
  if (!saved) throw new ApiError(500, 'Project could not be saved.');
  await recordChanges(db, userId, [{ entity: 'project', rowId: project.id }]);
  return saved;
}

export async function updateProject(
  db: Database,
  userId: string,
  id: string,
  project: {
    name: string;
    color: string;
    archived?: boolean;
    position?: number;
  },
  fields?: string[],
) {
  const current = await findProject(db, userId, id);
  if (!current) return null;
  const changed = (field: string) => !fields || fields.includes(field);
  await db
    .update(projects)
    .set({
      ...(changed('name') ? { name: project.name } : {}),
      ...(changed('color') ? { color: project.color } : {}),
      ...(changed('archived') ? { archived: project.archived ?? false } : {}),
      ...(changed('position')
        ? { position: project.position ?? current.position }
        : {}),
      updatedAt: nowIso(),
    })
    .where(and(eq(projects.userId, userId), eq(projects.id, id)));
  const saved = await findProject(db, userId, id);
  if (!saved) return null;
  await recordChanges(db, userId, [{ entity: 'project', rowId: id }]);
  return saved;
}

export async function deleteProject(db: Database, userId: string, id: string) {
  // D1 meta.changes also counts cascades; only the returned owner-scoped row
  // determines whether this resource existed.
  const result = await db
    .delete(projects)
    .where(and(eq(projects.userId, userId), eq(projects.id, id)))
    .returning({ id: projects.id })
    .get();
  if (!result) return false;
  await recordChanges(db, userId, [{ entity: 'project', rowId: id }]);
  return true;
}

export type WorkspaceChangeSet = {
  cursor: number;
  tasks: TaskResource[];
  deletedTaskIds: string[];
  projects: ProjectResource[];
  deletedProjectIds: string[];
  notes?: Note[];
  deletedNoteIds?: string[];
  hasAttachments: Record<string, boolean>;
};

/** Everything a device needs to move from `since` to the current state.
 *  `since: null` returns the full snapshot; otherwise only rows named by the
 *  change log since that cursor, with tombstones for rows that no longer
 *  exist. Rows changed and deleted within the window collapse into their
 *  tombstone because the read cannot find them. */
export async function workspaceDelta(
  db: Database,
  userId: string,
  since: number | null,
  includeNotes = false,
): Promise<WorkspaceChangeSet> {
  const head = await db
    .select({ seq: workspaceChanges.seq })
    .from(workspaceChanges)
    .orderBy(desc(workspaceChanges.seq))
    .limit(1)
    .get();
  const cursor = head?.seq ?? 0;
  if (since === null) {
    const [projectRows, taskRows, attachmentRows] = await Promise.all([
      listProjects(db, userId),
      listTasks(db, userId, null),
      db
        .select({ taskId: attachments.taskId })
        .from(attachments)
        .where(eq(attachments.userId, userId))
        .groupBy(attachments.taskId),
    ]);
    return {
      cursor,
      tasks: taskRows,
      deletedTaskIds: [],
      projects: projectRows,
      deletedProjectIds: [],
      ...(includeNotes
        ? { notes: await listNotes(db, userId), deletedNoteIds: [] }
        : {}),
      hasAttachments: Object.fromEntries(
        attachmentRows.map((row) => [row.taskId, true]),
      ),
    };
  }
  const entries = await db
    .select({ entity: workspaceChanges.entity, rowId: workspaceChanges.rowId })
    .from(workspaceChanges)
    .where(
      and(eq(workspaceChanges.userId, userId), gt(workspaceChanges.seq, since)),
    );
  const noteIds = new Set<string>();
  const taskIds = new Set<string>();
  const projectIds = new Set<string>();
  for (const entry of entries) {
    if (entry.entity === 'project') projectIds.add(entry.rowId);
    else if (entry.entity === 'note') noteIds.add(entry.rowId);
    else taskIds.add(entry.rowId); // Tasks and attachment flags resolve as rows.
  }
  const [projectRows, taskRows] = await Promise.all([
    projectIds.size
      ? db
          .select(projectSelection)
          .from(projects)
          .where(
            and(
              eq(projects.userId, userId),
              inArray(projects.id, [...projectIds]),
            ),
          )
      : Promise.resolve([]),
    taskIds.size
      ? db
          .select(taskSelection)
          .from(tasks)
          .where(and(eq(tasks.userId, userId), inArray(tasks.id, [...taskIds])))
      : Promise.resolve([]),
  ]);
  const changedProjects = projectRows.map(canonicalProjectRow);
  const changedTasks = taskRows.map(canonicalTaskRow);
  const flagIds = [
    ...new Set([...taskIds, ...changedTasks.map((row) => row.id)]),
  ];
  const flagRows = flagIds.length
    ? await db
        .select({ taskId: attachments.taskId })
        .from(attachments)
        .where(
          and(
            eq(attachments.userId, userId),
            inArray(attachments.taskId, flagIds),
          ),
        )
        .groupBy(attachments.taskId)
    : [];
  const survivingTasks = new Set(changedTasks.map((row) => row.id));
  const survivingProjects = new Set(changedProjects.map((row) => row.id));
  const withAttachments = new Set(flagRows.map((row) => row.taskId));
  const changedNotes = includeNotes
    ? await listNotes(db, userId, [...noteIds])
    : undefined;
  const survivingNotes = new Set(changedNotes?.map((note) => note.id));
  return {
    cursor,
    ...(changedNotes
      ? {
          notes: changedNotes,
          deletedNoteIds: [...noteIds].filter((id) => !survivingNotes.has(id)),
        }
      : {}),
    tasks: changedTasks,
    deletedTaskIds: [...taskIds].filter((id) => !survivingTasks.has(id)),
    projects: changedProjects,
    deletedProjectIds: [...projectIds].filter(
      (id) => !survivingProjects.has(id),
    ),
    // Every touched task reports its current truth, including `false`, so a
    // device whose last attachment was deleted elsewhere clears its flag.
    hasAttachments: Object.fromEntries(
      flagIds.map((id) => [id, withAttachments.has(id)]),
    ),
  };
}

export function nowIso() {
  return new Date().toISOString();
}

export async function findWeeklyNote(
  db: Database,
  userId: string,
  weekStart: string,
): Promise<WeeklyNote> {
  const note = await db
    .select({
      weekStart: weeklyNotes.weekStart,
      plan: weeklyNotes.plan,
      review: weeklyNotes.review,
      updatedAt: weeklyNotes.updatedAt,
    })
    .from(weeklyNotes)
    .where(
      and(eq(weeklyNotes.userId, userId), eq(weeklyNotes.weekStart, weekStart)),
    )
    .get();
  return note ?? { weekStart, plan: '', review: '', updatedAt: null };
}

export async function updateWeeklyNote(
  db: Database,
  userId: string,
  weekStart: string,
  patch: { plan?: string; review?: string },
) {
  const now = nowIso();
  const plan = patch.plan ?? '';
  const review = patch.review ?? '';
  const set =
    patch.plan !== undefined
      ? { plan, updatedAt: now }
      : { review, updatedAt: now };

  await db
    .insert(weeklyNotes)
    .values({ userId, weekStart, plan, review, createdAt: now, updatedAt: now })
    .onConflictDoUpdate({
      target: [weeklyNotes.userId, weeklyNotes.weekStart],
      set,
    });
  return findWeeklyNote(db, userId, weekStart);
}
