import type { TaskResource, WeeklyGoal } from '@/src/types';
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

export type AttachmentResource = {
  id: string;
  fileName: string;
  contentType: string;
  size: number;
  createdAt: string;
};

export type AttachmentRecord = AttachmentResource & { objectKey: string };

export type TaskDbRow = Omit<TaskResource, 'position' | 'aiAgent'> & {
  aiAgent: number | boolean;
  position: number | string;
};

export const TASK_COLUMNS =
  'id, title, notes, project_id AS projectId, parent_id AS parentId, ' +
  'due_date AS date, due_time AS time, completed_at AS completedAt, ' +
  'ai_agent AS aiAgent, cancelled_at AS cancelledAt, cancellation_reason AS cancellationReason, goal_week AS goalWeek, ' +
  'position, created_at AS createdAt, updated_at AS updatedAt';

export const PROJECT_COLUMNS =
  'id, name, color, archived, position, created_at AS createdAt, updated_at AS updatedAt';

export function taskResource(row: TaskDbRow): TaskResource {
  return {
    ...row,
    aiAgent: Boolean(row.aiAgent),
    position: Number(row.position),
  };
}

export function projectResource(
  row: Omit<ProjectResource, 'archived' | 'position'> & {
    archived: number | boolean;
    position: number | string;
  },
): ProjectResource {
  return {
    ...row,
    archived: Boolean(row.archived),
    position: Number(row.position),
  };
}

export async function findTask(
  db: D1Database,
  userId: string,
  taskId: string,
): Promise<TaskResource | null> {
  const row = await db
    .prepare(
      'SELECT ' + TASK_COLUMNS + ' FROM tasks WHERE user_id = ? AND id = ?',
    )
    .bind(userId, taskId)
    .first<TaskDbRow>();
  return row ? taskResource(row) : null;
}

export async function listTaskAttachments(
  db: D1Database,
  userId: string,
  taskId: string,
) {
  const result = await db
    .prepare(
      'SELECT id, file_name AS fileName, content_type AS contentType, size, created_at AS createdAt FROM attachments WHERE user_id = ? AND task_id = ? ORDER BY created_at, id',
    )
    .bind(userId, taskId)
    .all<AttachmentResource>();
  return result.results;
}

export async function findAttachment(
  db: D1Database,
  userId: string,
  id: string,
): Promise<AttachmentRecord | null> {
  return db
    .prepare(
      'SELECT id, object_key AS objectKey, file_name AS fileName, content_type AS contentType, size, created_at AS createdAt FROM attachments WHERE user_id = ? AND id = ?',
    )
    .bind(userId, id)
    .first<AttachmentRecord>();
}

export async function createAttachment(
  db: D1Database,
  userId: string,
  taskId: string,
  attachment: AttachmentRecord,
) {
  await db
    .prepare(
      'INSERT INTO attachments (id, user_id, task_id, object_key, file_name, content_type, size, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    )
    .bind(
      attachment.id,
      userId,
      taskId,
      attachment.objectKey,
      attachment.fileName,
      attachment.contentType,
      attachment.size,
      attachment.createdAt,
    )
    .run();
  return attachment;
}

export async function deleteAttachment(
  db: D1Database,
  userId: string,
  id: string,
) {
  const result = await db
    .prepare('DELETE FROM attachments WHERE user_id = ? AND id = ?')
    .bind(userId, id)
    .run();
  return result.meta.changes === 1;
}

export async function listTasks(
  db: D1Database,
  userId: string,
  projectId: string | null,
) {
  if (projectId && !(await findProject(db, userId, projectId)))
    throw new ApiError(404, 'Project not found.');
  const query = projectId
    ? 'SELECT ' +
      TASK_COLUMNS +
      ' FROM tasks WHERE user_id = ? AND project_id = ? ORDER BY parent_id, position, created_at'
    : 'SELECT ' +
      TASK_COLUMNS +
      ' FROM tasks WHERE user_id = ? ORDER BY parent_id, position, created_at';
  const statement = db.prepare(query);
  const result = await (
    projectId ? statement.bind(userId, projectId) : statement.bind(userId)
  ).all<TaskDbRow>();
  return result.results.map(taskResource);
}

export async function createTask(
  db: D1Database,
  userId: string,
  task: Omit<TaskResource, 'createdAt' | 'updatedAt'>,
) {
  await validateTaskRelations(db, userId, task);
  const now = nowIso();
  await db
    .prepare(
      'INSERT INTO tasks (id, user_id, project_id, parent_id, title, notes, due_date, due_time, completed_at, ai_agent, cancelled_at, cancellation_reason, goal_week, position, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    )
    .bind(
      task.id,
      userId,
      task.projectId,
      task.parentId,
      task.title,
      task.notes,
      task.date,
      task.time,
      task.completedAt,
      Number(task.aiAgent ?? false),
      task.cancelledAt ?? null,
      task.cancellationReason ?? '',
      task.goalWeek ?? null,
      task.position,
      now,
      now,
    )
    .run();
  const saved = await findTask(db, userId, task.id);
  if (!saved) throw new ApiError(500, 'Task could not be saved.');
  return saved;
}

export async function updateTask(
  db: D1Database,
  userId: string,
  id: string,
  task: Omit<TaskResource, 'id' | 'createdAt' | 'updatedAt'>,
) {
  const current = await findTask(db, userId, id);
  if (!current) return null;
  await validateTaskRelations(db, userId, { id, ...task });
  const now = nowIso();
  const update = db
    .prepare(
      'UPDATE tasks SET project_id = ?, parent_id = ?, title = ?, notes = ?, due_date = ?, due_time = ?, completed_at = ?, ai_agent = ?, cancelled_at = ?, cancellation_reason = ?, goal_week = ?, position = ?, updated_at = ? WHERE user_id = ? AND id = ?',
    )
    .bind(
      task.projectId,
      task.parentId,
      task.title,
      task.notes,
      task.date,
      task.time,
      task.completedAt,
      Number(task.aiAgent ?? false),
      task.cancelledAt ?? null,
      task.cancellationReason ?? '',
      task.goalWeek ?? null,
      task.position,
      now,
      userId,
      id,
    );
  if (current.parentId === null && task.parentId !== null) {
    const moveChildren = db
      .prepare(
        'UPDATE tasks SET project_id = ?, parent_id = ?, updated_at = ? WHERE user_id = ? AND parent_id = ?',
      )
      .bind(task.projectId, task.parentId, now, userId, id);
    await db.batch([moveChildren, update]);
  } else if (
    current.parentId === null &&
    current.projectId !== task.projectId
  ) {
    const moveChildren = db
      .prepare(
        'UPDATE tasks SET project_id = ?, updated_at = ? WHERE user_id = ? AND parent_id = ?',
      )
      .bind(task.projectId, now, userId, id);
    await db.batch([moveChildren, update]);
  } else {
    await update.run();
  }
  const saved = await findTask(db, userId, id);
  if (!saved) throw new ApiError(500, 'Task could not be saved.');
  return saved;
}

export async function deleteTask(db: D1Database, userId: string, id: string) {
  const task = await db
    .prepare('SELECT id FROM tasks WHERE user_id = ? AND id = ?')
    .bind(userId, id)
    .first<{ id: string }>();
  if (!task) return false;
  await db
    .prepare('DELETE FROM tasks WHERE user_id = ? AND id = ?')
    .bind(userId, id)
    .run();
  return true;
}

export async function attachmentKeysForTaskTree(
  db: D1Database,
  userId: string,
  taskId: string,
) {
  const result = await db
    .prepare(
      'SELECT attachments.object_key AS objectKey FROM attachments INNER JOIN tasks ON tasks.id = attachments.task_id WHERE attachments.user_id = ? AND tasks.user_id = ? AND (tasks.id = ? OR tasks.parent_id = ?)',
    )
    .bind(userId, userId, taskId, taskId)
    .all<{ objectKey: string }>();
  return result.results.map((row) => row.objectKey);
}

async function validateTaskRelations(
  db: D1Database,
  userId: string,
  task: Pick<TaskResource, 'id' | 'projectId' | 'parentId'>,
) {
  if (task.projectId && !(await findProject(db, userId, task.projectId)))
    throw new ApiError(400, 'Project not found.');
  if (!task.parentId) return;
  if (task.parentId === task.id)
    throw new ApiError(400, 'A task cannot be its own parent.');
  const parent = await db
    .prepare(
      'SELECT id, parent_id AS parentId, project_id AS projectId FROM tasks WHERE user_id = ? AND id = ?',
    )
    .bind(userId, task.parentId)
    .first<{
      id: string;
      parentId: string | null;
      projectId: string | null;
    }>();
  if (!parent || parent.parentId)
    throw new ApiError(400, 'Choose a top-level task as the parent.');
  if (parent.projectId !== task.projectId)
    throw new ApiError(400, 'A subtask must stay in its parent project.');
}

export async function findProject(
  db: D1Database,
  userId: string,
  projectId: string,
): Promise<ProjectResource | null> {
  const row = await db
    .prepare(
      'SELECT ' +
        PROJECT_COLUMNS +
        ' FROM projects WHERE user_id = ? AND id = ?',
    )
    .bind(userId, projectId)
    .first<
      Omit<ProjectResource, 'archived' | 'position'> & {
        archived: number | boolean;
        position: number | string;
      }
    >();
  return row ? projectResource(row) : null;
}

export async function listProjects(db: D1Database, userId: string) {
  const result = await db
    .prepare(
      'SELECT ' +
        PROJECT_COLUMNS +
        ' FROM projects WHERE user_id = ? ORDER BY position, created_at',
    )
    .bind(userId)
    .all<Parameters<typeof projectResource>[0]>();
  return result.results.map(projectResource);
}

export async function createProject(
  db: D1Database,
  userId: string,
  project: {
    id: string;
    name: string;
    color: string;
    archived?: boolean;
    position?: number;
  },
) {
  const position =
    project.position ??
    (
      await db
        .prepare(
          'SELECT COALESCE(MAX(position), -1) + 1 AS position FROM projects WHERE user_id = ?',
        )
        .bind(userId)
        .first<{ position: number }>()
    )?.position ??
    0;
  const now = nowIso();
  await db
    .prepare(
      'INSERT INTO projects (id, user_id, name, color, archived, position, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    )
    .bind(
      project.id,
      userId,
      project.name,
      project.color,
      Number(project.archived ?? false),
      position,
      now,
      now,
    )
    .run();
  const saved = await findProject(db, userId, project.id);
  if (!saved) throw new ApiError(500, 'Project could not be saved.');
  return saved;
}

export async function updateProject(
  db: D1Database,
  userId: string,
  id: string,
  project: {
    name: string;
    color: string;
    archived?: boolean;
    position?: number;
  },
) {
  const current = await findProject(db, userId, id);
  if (!current) return null;
  await db
    .prepare(
      'UPDATE projects SET name = ?, color = ?, archived = ?, position = ?, updated_at = ? WHERE user_id = ? AND id = ?',
    )
    .bind(
      project.name,
      project.color,
      Number(project.archived ?? false),
      project.position ?? current.position,
      nowIso(),
      userId,
      id,
    )
    .run();
  return findProject(db, userId, id);
}

export async function deleteProject(
  db: D1Database,
  userId: string,
  id: string,
) {
  const result = await db
    .prepare('DELETE FROM projects WHERE user_id = ? AND id = ?')
    .bind(userId, id)
    .run();
  return result.meta.changes === 1;
}

export function nowIso() {
  return new Date().toISOString();
}

// D1 batch commits the parent and children together. Attachments remain on the source.
export async function duplicateTask(
  db: D1Database,
  userId: string,
  id: string,
  projectId: string | null,
) {
  const source = await findTask(db, userId, id);
  if (!source) throw new ApiError(404, 'Task not found.');
  if (projectId && !(await findProject(db, userId, projectId)))
    throw new ApiError(400, 'Project not found.');
  const children = await db
    .prepare(
      'SELECT ' +
        TASK_COLUMNS +
        ' FROM tasks WHERE user_id = ? AND parent_id = ? ORDER BY position, created_at',
    )
    .bind(userId, id)
    .all<TaskDbRow>();
  const rootId = crypto.randomUUID();
  const now = nowIso();
  const position =
    (
      await db
        .prepare(
          'SELECT COALESCE(MAX(position), -1) + 1 AS position FROM tasks WHERE user_id = ? AND parent_id IS NULL',
        )
        .bind(userId)
        .first<{ position: number }>()
    )?.position ?? 0;
  const copies = [source, ...children.results.map(taskResource)].map(
    (task, index) => ({
      ...task,
      id: index === 0 ? rootId : crypto.randomUUID(),
      title: index === 0 ? task.title.slice(0, 293) + ' (copy)' : task.title,
      parentId: index === 0 ? null : rootId,
      projectId,
      date: null,
      time: null,
      completedAt: null,
      cancelledAt: null,
      cancellationReason: '',
      position: index === 0 ? position : task.position,
      createdAt: now,
      updatedAt: now,
    }),
  );
  await db.batch(
    copies.map((task) =>
      db
        .prepare(
          'INSERT INTO tasks (id, user_id, project_id, parent_id, title, notes, due_date, due_time, completed_at, ai_agent, cancelled_at, cancellation_reason, goal_week, position, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        )
        .bind(
          task.id,
          userId,
          projectId,
          task.parentId,
          task.title,
          task.notes,
          null,
          null,
          null,
          Number(task.aiAgent ?? false),
          null,
          '',
          task.goalWeek ?? null,
          task.position,
          now,
          now,
        ),
    ),
  );
  return copies;
}

export async function listWeeklyGoals(
  db: D1Database,
  userId: string,
): Promise<WeeklyGoal[]> {
  const result = await db
    .prepare(
      'SELECT week_start AS weekStart, title, updated_at AS updatedAt FROM weekly_goals WHERE user_id = ? ORDER BY week_start DESC',
    )
    .bind(userId)
    .all<WeeklyGoal>();
  return result.results;
}

export async function saveWeeklyGoal(
  db: D1Database,
  userId: string,
  weekStart: string,
  title: string,
): Promise<WeeklyGoal> {
  const goal = { weekStart, title, updatedAt: nowIso() };
  await db
    .prepare(
      'INSERT INTO weekly_goals (user_id, week_start, title, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(user_id, week_start) DO UPDATE SET title = excluded.title, updated_at = excluded.updated_at',
    )
    .bind(userId, weekStart, title, goal.updatedAt)
    .run();
  return goal;
}
