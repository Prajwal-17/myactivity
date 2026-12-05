import type { Database } from '@/db';
import {
  and,
  asc,
  desc,
  eq,
  exists,
  inArray,
  isNotNull,
  isNull,
  max,
  notExists,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import { attachments, projects, tasks, trashFiles } from '@/db/schema';
import type {
  Project,
  TaskResource,
  TrashDestination,
} from '@myactivity/shared/domain';
import type { TaskPurge } from '@myactivity/shared/api/workspace-protocol';
import { dayKey, shiftDay } from '@myactivity/shared/domain/dates';
import { moveToUndatedList } from '@myactivity/shared/domain/task-lists';
import { ApiError } from '@/src/http';

export type ProjectResource = {
  id: string;
  name: string;
  description: string;
  color: string;
  headings: NonNullable<Project['headings']>;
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

const taskSelection = {
  id: tasks.id,
  title: tasks.title,
  notes: tasks.notes,
  projectId: tasks.projectId,
  parentId: tasks.parentId,
  headingId: tasks.headingId,
  date: tasks.dueDate,
  undatedList: tasks.undatedList,
  time: tasks.dueTime,
  completedAt: tasks.completedAt,
  position: tasks.position,
  createdAt: tasks.createdAt,
  updatedAt: tasks.updatedAt,
};

const projectSelection = {
  id: projects.id,
  name: projects.name,
  description: projects.description,
  headings: projects.headings,
  color: projects.color,
  archived: projects.archived,
  position: projects.position,
  createdAt: projects.createdAt,
  updatedAt: projects.updatedAt,
};

function trashedParent(db: Database) {
  const parent = alias(tasks, 'parent');
  return db
    .select({ id: parent.id })
    .from(parent)
    .where(
      and(
        eq(parent.id, tasks.parentId),
        eq(parent.userId, tasks.userId),
        isNotNull(parent.deletedAt),
      ),
    );
}

export async function findTask(
  db: Database,
  userId: string,
  taskId: string,
): Promise<TaskResource | null> {
  return (
    (await db
      .select(taskSelection)
      .from(tasks)
      .where(
        and(
          eq(tasks.userId, userId),
          eq(tasks.id, taskId),
          isNull(tasks.deletedAt),
          notExists(trashedParent(db)),
        ),
      )
      .get()) ?? null
  );
}

export async function listTaskAttachments(
  db: Database,
  userId: string,
  taskId: string,
) {
  return db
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
}

export async function findAttachment(
  db: Database,
  userId: string,
  id: string,
): Promise<(AttachmentRecord & { taskId: string }) | null> {
  return (
    (await db
      .select({
        id: attachments.id,
        taskId: attachments.taskId,
        objectKey: attachments.objectKey,
        fileName: attachments.fileName,
        contentType: attachments.contentType,
        size: attachments.size,
        createdAt: attachments.createdAt,
      })
      .from(attachments)
      .where(and(eq(attachments.userId, userId), eq(attachments.id, id)))
      .get()) ?? null
  );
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

  return db
    .select(taskSelection)
    .from(tasks)
    .where(and(where, isNull(tasks.deletedAt), notExists(trashedParent(db))))
    .orderBy(asc(tasks.parentId), asc(tasks.position), asc(tasks.createdAt));
}

export async function createTask(
  db: Database,
  userId: string,
  task: Omit<TaskResource, 'createdAt' | 'updatedAt'>,
) {
  await validateTaskRelations(db, userId, task);
  const now = nowIso();
  const [saved] = await db
    .insert(tasks)
    .values({
      id: task.id,
      userId,
      projectId: task.projectId,
      parentId: task.parentId,
      headingId: task.headingId,
      title: task.title,
      notes: task.notes,
      dueDate: task.date,
      undatedList: task.undatedList,
      dueTime: task.time,
      completedAt: task.completedAt,
      position: task.position,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoNothing({ target: tasks.id })
    .returning(taskSelection);
  if (!saved) throw new ApiError(409, 'This task ID is already in use.');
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
    current.projectId !== task.projectId ||
    current.headingId !== task.headingId
  )
    await validateTaskRelations(db, userId, { id, ...task });

  const now = nowIso();
  const shouldUpdate = (field: string) =>
    !options.fields || options.fields.includes(field);
  const fields: Partial<typeof tasks.$inferInsert> = { updatedAt: now };
  if (shouldUpdate('projectId')) fields.projectId = task.projectId;
  if (shouldUpdate('parentId')) fields.parentId = task.parentId;
  if (current.headingId !== task.headingId)
    fields.headingId = task.headingId ?? null;
  if (shouldUpdate('title')) fields.title = task.title;
  if (shouldUpdate('notes')) fields.notes = task.notes;
  if (shouldUpdate('date')) fields.dueDate = task.date;
  if (shouldUpdate('undatedList')) fields.undatedList = task.undatedList;
  if (shouldUpdate('time')) fields.dueTime = task.time;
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

export async function trashTask(db: Database, userId: string, id: string) {
  return db
    .update(tasks)
    .set({ deletedAt: nowIso() })
    .where(
      and(
        eq(tasks.userId, userId),
        eq(tasks.id, id),
        isNull(tasks.deletedAt),
        notExists(trashedParent(db)),
      ),
    )
    .returning({ id: tasks.id })
    .get();
}

export async function listTrashedTasks(
  db: Database,
  userId: string,
  projectId?: string,
) {
  if (projectId && !(await findProject(db, userId, projectId)))
    throw new ApiError(404, 'Project not found.');
  const rows = await db
    .select({ ...taskSelection, deletedAt: tasks.deletedAt })
    .from(tasks)
    .where(
      and(
        eq(tasks.userId, userId),
        projectId ? eq(tasks.projectId, projectId) : undefined,
        or(isNotNull(tasks.deletedAt), exists(trashedParent(db))),
      ),
    )
    .orderBy(desc(tasks.deletedAt), desc(tasks.updatedAt), asc(tasks.id));
  // A separately deleted subtask gets its own Trash row even when its parent was also deleted.
  return rows.map((row) => (row.deletedAt ? { ...row, parentId: null } : row));
}

export async function restoreTask(
  db: Database,
  userId: string,
  id: string,
  target:
    | (TrashDestination & { deletedAt: string })
    | { destination: 'original'; deletedAt?: string }
    | 'original',
) {
  const original = target === 'original' || target.destination === 'original';
  const expectedDeletedAt =
    target === 'original' ? undefined : target.deletedAt;
  const owner = and(eq(tasks.userId, userId), eq(tasks.id, id));
  const task = await db
    .select({ ...taskSelection, deletedAt: tasks.deletedAt })
    .from(tasks)
    .where(owner)
    .get();
  if (!task) throw new ApiError(404, 'Task not found.');
  if (
    original &&
    !expectedDeletedAt &&
    !task.deletedAt &&
    (await findTask(db, userId, id))
  )
    return;
  if (
    !task.deletedAt ||
    (expectedDeletedAt && task.deletedAt !== expectedDeletedAt)
  )
    throw new ApiError(409, 'This task changed. Refresh Trash and try again.');
  if (original) {
    if (task.parentId && !(await findTask(db, userId, task.parentId)))
      throw new ApiError(409, 'Restore the parent task first.');
    const restored = await db
      .update(tasks)
      .set({ deletedAt: null })
      .where(and(owner, eq(tasks.deletedAt, task.deletedAt)));
    if (
      !restored.meta.changes &&
      (expectedDeletedAt || !(await findTask(db, userId, id)))
    )
      throw new ApiError(
        409,
        'This task changed. Refresh Trash and try again.',
      );
    return;
  }
  const projectId =
    target.destination === 'project'
      ? target.projectId
      : target.destination === 'today' || target.destination === 'upcoming'
        ? task.projectId
        : null;
  const project = projectId && (await findProject(db, userId, projectId));
  if (target.destination === 'project' && (!project || project.archived))
    throw new ApiError(
      409,
      'That project is unavailable. Choose another destination.',
    );
  const nextProjectId = project && !project.archived ? project.id : null;
  const schedule =
    target.destination === 'project'
      ? { undatedList: null }
      : target.destination === 'today' || target.destination === 'upcoming'
        ? {
            dueDate:
              target.destination === 'today' ? dayKey() : shiftDay(dayKey(), 1),
            dueTime: null,
            completedAt: null,
          }
        : {
            undatedList: moveToUndatedList(target.destination).undatedList,
            dueDate: null,
            dueTime: null,
            completedAt: null,
          };
  const update = db
    .update(tasks)
    .set({
      ...schedule,
      projectId: nextProjectId,
      parentId: null,
      headingId: nextProjectId === task.projectId ? task.headingId : null,
      deletedAt: null,
      updatedAt: nowIso(),
    })
    .where(owner);
  if (nextProjectId !== task.projectId) {
    await db.batch([
      update,
      db
        .update(tasks)
        .set({ projectId: nextProjectId })
        .where(and(eq(tasks.userId, userId), eq(tasks.parentId, id))),
    ]);
  } else await update;
}

async function purgeTasks(
  db: Database,
  userId: string,
  predicate: SQL | undefined,
) {
  const root = and(eq(tasks.userId, userId), predicate);
  const deletedRoots = db.select({ id: tasks.id }).from(tasks).where(root);
  const files = db
    .select({ userId: attachments.userId, objectKey: attachments.objectKey })
    .from(attachments)
    .innerJoin(tasks, eq(tasks.id, attachments.taskId))
    .where(
      and(
        eq(tasks.userId, userId),
        eq(attachments.userId, userId),
        or(
          inArray(tasks.id, deletedRoots),
          inArray(tasks.parentId, deletedRoots),
        ),
      ),
    );
  const [, deleted] = await db.batch([
    db.insert(trashFiles).select(files).onConflictDoNothing(),
    db.delete(tasks).where(root),
  ]);
  return deleted.meta.changes;
}

export async function emptyTaskTrash(db: Database, userId: string) {
  await purgeTasks(db, userId, isNotNull(tasks.deletedAt));
}

export async function permanentlyDeleteTasks(
  db: Database,
  userId: string,
  target: TaskPurge,
) {
  const predicate =
    target.source === 'trash'
      ? and(eq(tasks.id, target.id), eq(tasks.deletedAt, target.deletedAt))
      : inArray(
          tasks.id,
          // Bind the selection as one value so large selections fit D1's parameter limit.
          sql`(select value from json_each(${JSON.stringify(target.ids)}))`,
        );
  const deleted = await purgeTasks(db, userId, predicate);
  if (target.source === 'trash' && !deleted)
    throw new ApiError(409, 'This task changed. Refresh Trash and try again.');
}

export async function cleanTrashFiles(
  db: Database,
  bucket: R2Bucket,
  userId: string,
) {
  // D1 commits the purge and cleanup queue together. R2 deletes are idempotent.
  const keys = await db
    .select({ key: trashFiles.objectKey })
    .from(trashFiles)
    .where(eq(trashFiles.userId, userId))
    .limit(90);
  if (!keys.length) return false;
  const objects = keys.map(({ key }) => key);
  await bucket.delete(objects);
  await db
    .delete(trashFiles)
    .where(
      and(
        eq(trashFiles.userId, userId),
        inArray(trashFiles.objectKey, objects),
      ),
    );
  return keys.length === 90;
}

async function validateTaskRelations(
  db: Database,
  userId: string,
  task: Pick<TaskResource, 'id' | 'projectId' | 'parentId' | 'headingId'>,
) {
  const project =
    task.projectId && (await findProject(db, userId, task.projectId));
  if (task.projectId && !project) throw new ApiError(400, 'Project not found.');
  if (
    task.headingId &&
    (task.parentId ||
      !project ||
      !project.headings.some(({ id }) => id === task.headingId))
  )
    throw new ApiError(400, 'Choose a heading in this project.');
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
    .where(
      and(
        eq(tasks.userId, userId),
        eq(tasks.id, task.parentId),
        isNull(tasks.deletedAt),
      ),
    )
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
  return (
    (await db
      .select(projectSelection)
      .from(projects)
      .where(and(eq(projects.userId, userId), eq(projects.id, projectId)))
      .get()) ?? null
  );
}

export async function listProjects(db: Database, userId: string) {
  return db
    .select(projectSelection)
    .from(projects)
    .where(eq(projects.userId, userId))
    .orderBy(asc(projects.position), asc(projects.createdAt));
}

export async function createProject(
  db: Database,
  userId: string,
  project: Project,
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
  const [saved] = await db
    .insert(projects)
    .values({
      id: project.id,
      userId,
      name: project.name,
      description: project.description ?? '',
      color: project.color,
      headings: project.headings ?? [],
      archived: project.archived ?? false,
      position,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoNothing({ target: projects.id })
    .returning(projectSelection);
  if (!saved) throw new ApiError(409, 'This project ID is already in use.');
  return saved;
}

export async function updateProject(
  db: Database,
  userId: string,
  id: string,
  project: Omit<Project, 'id'>,
  fields?: string[],
) {
  const current = await findProject(db, userId, id);
  if (!current) return null;
  const changed = (field: string) => !fields || fields.includes(field);
  const update = db
    .update(projects)
    .set({
      ...(changed('name') ? { name: project.name } : {}),
      ...(changed('description')
        ? { description: project.description ?? '' }
        : {}),
      ...(changed('color') ? { color: project.color } : {}),
      ...(changed('headings') ? { headings: project.headings ?? [] } : {}),
      ...(changed('archived') ? { archived: project.archived ?? false } : {}),
      ...(changed('position')
        ? { position: project.position ?? current.position }
        : {}),
      updatedAt: nowIso(),
    })
    .where(and(eq(projects.userId, userId), eq(projects.id, id)));
  const kept = new Set(project.headings?.map((heading) => heading.id));
  const removed = changed('headings')
    ? current.headings
        .map((heading) => heading.id)
        .filter((headingId) => !kept.has(headingId))
    : [];
  if (removed.length)
    await db.batch([
      update,
      db
        .update(tasks)
        .set({ headingId: null })
        .where(
          and(
            eq(tasks.userId, userId),
            eq(tasks.projectId, id),
            inArray(tasks.headingId, removed),
          ),
        ),
    ]);
  else await update;
  return findProject(db, userId, id);
}

export async function deleteProject(db: Database, userId: string, id: string) {
  // D1 meta.changes also counts cascades; only the returned owner-scoped row
  // determines whether this resource existed.
  const [, deleted] = await db.batch([
    db
      .update(tasks)
      .set({ headingId: null })
      .where(
        and(
          eq(tasks.userId, userId),
          eq(tasks.projectId, id),
          isNotNull(tasks.headingId),
        ),
      ),
    db
      .delete(projects)
      .where(and(eq(projects.userId, userId), eq(projects.id, id)))
      .returning({ id: projects.id }),
  ]);
  return deleted.length > 0;
}

export function nowIso() {
  return new Date().toISOString();
}
