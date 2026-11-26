import type { Database } from '@/db';
import { and, asc, eq, max, or } from 'drizzle-orm';
import { attachments, projects, tasks, weeklyNotes } from '@/db/schema';
import type { TaskResource, WeeklyNote } from '@myactivity/shared/domain';
import {
  canonicalInstantOrNull,
  normalizeSchedule,
} from '@myactivity/shared/domain';
import { ApiError } from './http';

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
  return attachment;
}

export async function deleteAttachment(
  db: Database,
  userId: string,
  id: string,
) {
  const result = await db
    .delete(attachments)
    .where(and(eq(attachments.userId, userId), eq(attachments.id, id)))
    .run();
  return result.meta.changes === 1;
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
    completedAt: task.completedAt,
    position: task.position,
    createdAt: now,
    updatedAt: now,
  });
  const saved = await findTask(db, userId, task.id);
  if (!saved) throw new ApiError(500, 'Task could not be saved.');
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
  return Boolean(result);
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
  return findProject(db, userId, id);
}

export async function deleteProject(db: Database, userId: string, id: string) {
  // D1 meta.changes also counts cascades; only the returned owner-scoped row
  // determines whether this resource existed.
  const result = await db
    .delete(projects)
    .where(and(eq(projects.userId, userId), eq(projects.id, id)))
    .returning({ id: projects.id })
    .get();
  return Boolean(result);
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
