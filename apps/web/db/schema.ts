import { sql } from 'drizzle-orm';
import {
  check,
  type AnySQLiteColumn,
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';

export const user = sqliteTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: integer('email_verified', { mode: 'boolean' })
    .notNull()
    .default(false),
  image: text('image'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
});

export const session = sqliteTable(
  'session',
  {
    id: text('id').primaryKey(),
    expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
    token: text('token').notNull().unique(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
  },
  (table) => [index('idx_session_user').on(table.userId)],
);

export const account = sqliteTable(
  'account',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: integer('access_token_expires_at', {
      mode: 'timestamp_ms',
    }),
    refreshTokenExpiresAt: integer('refresh_token_expires_at', {
      mode: 'timestamp_ms',
    }),
    scope: text('scope'),
    password: text('password'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (table) => [
    index('idx_account_user').on(table.userId),
    uniqueIndex('account_provider_account_unique').on(
      table.providerId,
      table.accountId,
    ),
  ],
);

export const verification = sqliteTable(
  'verification',
  {
    id: text('id').primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (table) => [index('idx_verification_identifier').on(table.identifier)],
);

export const rateLimit = sqliteTable('rate_limit', {
  id: text('id').primaryKey(),
  key: text('key').notNull().unique(),
  count: integer('count').notNull(),
  lastRequest: integer('last_request').notNull(),
});

export const projects = sqliteTable(
  'projects',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    color: text('color').notNull(),
    archived: integer('archived', { mode: 'boolean' }).notNull().default(false),
    position: real('position').notNull().default(0),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('projects_user_position_created').on(
      table.userId,
      table.position,
      table.createdAt,
    ),
    check(
      'projects_color_valid',
      sql.raw("color IN ('violet', 'blue', 'green', 'orange', 'rose')"),
    ),
    check('projects_name_valid', sql.raw('length(trim(name)) > 0')),
  ],
);

export const tasks = sqliteTable(
  'tasks',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    projectId: text('project_id').references(() => projects.id, {
      onDelete: 'set null',
    }),
    parentId: text('parent_id').references((): AnySQLiteColumn => tasks.id, {
      onDelete: 'cascade',
    }),
    title: text('title').notNull(),
    notes: text('notes').notNull().default(''),
    dueDate: text('due_date'),
    dueTime: text('due_time'),
    endTime: text('end_time'),
    dayPart: text('day_part', { enum: ['morning', 'afternoon', 'evening'] }),
    completedAt: text('completed_at'),
    position: real('position').notNull().default(0),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('tasks_user_parent_position_created').on(
      table.userId,
      table.parentId,
      table.position,
      table.createdAt,
    ),
    index('tasks_user_project_parent_position_created').on(
      table.userId,
      table.projectId,
      table.parentId,
      table.position,
      table.createdAt,
    ),
    check(
      'tasks_day_part_requires_date',
      sql.raw(
        "day_part IS NULL OR (due_date IS NOT NULL AND day_part IN ('morning', 'afternoon', 'evening'))",
      ),
    ),
    check('tasks_title_valid', sql.raw('length(trim(title)) > 0')),
    check(
      'tasks_time_requires_date',
      sql.raw('due_time IS NULL OR due_date IS NOT NULL'),
    ),
    check(
      'tasks_end_time_requires_schedule',
      sql.raw(
        'end_time IS NULL OR (due_date IS NOT NULL AND due_time IS NOT NULL)',
      ),
    ),
  ],
);

/** Append-only change log powering incremental sync. Clients keep the highest
 *  `seq` they have applied and read only entries beyond it; rows are pointers
 *  (entity + id), never payloads, so entries stay tiny and the delta endpoint
 *  always returns authoritative row state. The log is intentionally unbounded
 *  for the lifetime of an account — it is pruned when the account is deleted —
 *  so a client offline for any duration can always catch up from its cursor
 *  without a fallback full refresh. */
export const workspaceChanges = sqliteTable(
  'workspace_changes',
  {
    seq: integer('seq').primaryKey({ autoIncrement: true }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    entity: text('entity').notNull(),
    rowId: text('row_id').notNull(),
  },
  (table) => [
    index('workspace_changes_user_seq').on(table.userId, table.seq),
    check(
      'workspace_changes_entity_valid',
      sql.raw("entity IN ('task', 'project', 'attachment', 'note')"),
    ),
  ],
);

export const weeklyNotes = sqliteTable(
  'weekly_notes',
  {
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    weekStart: text('week_start').notNull(),
    plan: text('plan').notNull().default(''),
    review: text('review').notNull().default(''),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.weekStart] }),
    check(
      'weekly_notes_week_start_valid',
      sql.raw("week_start GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'"),
    ),
  ],
);

export const attachments = sqliteTable(
  'attachments',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    taskId: text('task_id')
      .notNull()
      .references(() => tasks.id, { onDelete: 'cascade' }),
    objectKey: text('object_key').notNull().unique(),
    fileName: text('file_name').notNull(),
    contentType: text('content_type').notNull(),
    size: integer('size').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (table) => [
    index('attachments_user_task_created_id').on(
      table.userId,
      table.taskId,
      table.createdAt,
      table.id,
    ),
    check('attachments_size_valid', sql.raw('size > 0 AND size <= 31457280')),
    check('attachments_file_name_valid', sql.raw('length(file_name) > 0')),
  ],
);

export const notes = sqliteTable(
  'notes',
  {
    id: text('id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    body: text('body').notNull(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
    revision: integer('revision').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.id] }),
    index('notes_owner_updated_id').on(table.userId, table.updatedAt, table.id),
  ],
);

export const noteReceipts = sqliteTable(
  'note_receipts',
  {
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    mutationId: text('mutation_id').notNull(),
    hash: text('hash').notNull(),
    acknowledgement: text('acknowledgement').notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.mutationId] })],
);

export const fileCleanup = sqliteTable(
  'file_cleanup',
  {
    objectKey: text('object_key').primaryKey(),
    userId: text('user_id').notNull(),
  },
  (table) => [index('file_cleanup_owner').on(table.userId)],
);
