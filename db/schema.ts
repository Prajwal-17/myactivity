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
    check('tasks_title_valid', sql.raw('length(trim(title)) > 0')),
    check(
      'tasks_time_requires_date',
      sql.raw('due_time IS NULL OR due_date IS NOT NULL'),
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

export const curiosityItems = sqliteTable(
  'curiosity_items',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    question: text('question').notNull(),
    notes: text('notes').notNull().default(''),
    position: real('position').notNull().default(0),
    archivedAt: text('archived_at'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('curiosity_owner_position').on(t.userId, t.position)],
);

export const planningItems = sqliteTable(
  'planning_items',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    lineageId: text('lineage_id').notNull(),
    originWeekStart: text('origin_week_start').notNull(),
    kind: text('kind', { enum: ['outcome', 'work'] }).notNull(),
    title: text('title').notNull(),
    notes: text('notes').notNull().default(''),
    originalTitle: text('original_title').notNull(),
    originalAnchorKind: text('original_anchor_kind', {
      enum: ['dates', 'weeks'],
    }),
    originalStart: text('original_start'),
    originalEnd: text('original_end'),
    intendedAnchorKind: text('intended_anchor_kind', {
      enum: ['dates', 'weeks'],
    }),
    intendedStart: text('intended_start'),
    intendedEnd: text('intended_end'),
    wasPlanned: integer('was_planned', { mode: 'boolean' }).notNull(),
    parentOutcomeId: text('parent_outcome_id').references(
      (): AnySQLiteColumn => planningItems.id,
      { onDelete: 'set null' },
    ),
    position: real('position').notNull().default(0),
    disposition: text('disposition', {
      enum: ['open', 'done', 'rescheduled', 'dropped'],
    })
      .notNull()
      .default('open'),
    completedOn: text('completed_on'),
    completedAt: text('completed_at'),
    carriedFromId: text('carried_from_id').references(
      (): AnySQLiteColumn => planningItems.id,
    ),
    carriedToId: text('carried_to_id').references(
      (): AnySQLiteColumn => planningItems.id,
    ),
    sourceCuriosityId: text('source_curiosity_id').references(
      () => curiosityItems.id,
      { onDelete: 'set null' },
    ),
    sourceTaskId: text('source_task_id').references(() => tasks.id, {
      onDelete: 'set null',
    }),
    sourceKey: text('source_key'),
    revision: integer('revision').notNull().default(1),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    index('planning_owner_origin_position').on(
      t.userId,
      t.originWeekStart,
      t.position,
    ),
    index('planning_owner_original').on(t.userId, t.originalStart),
    index('planning_owner_intended').on(t.userId, t.intendedStart),
    index('planning_owner_completed').on(t.userId, t.completedOn),
    uniqueIndex('planning_owner_source').on(t.userId, t.sourceKey),
    check('planning_kind', sql.raw("kind IN ('work', 'outcome')")),
    check(
      'planning_disposition',
      sql.raw("disposition IN ('open','done','rescheduled','dropped')"),
    ),
    check(
      'planning_ranges',
      sql.raw(
        "(was_planned = 1 AND original_anchor_kind IN ('dates','weeks') AND intended_anchor_kind IN ('dates','weeks') AND original_start IS NOT NULL AND original_end >= original_start AND intended_start IS NOT NULL AND intended_end >= intended_start) OR (was_planned = 0 AND kind = 'work' AND original_anchor_kind IS NULL AND original_start IS NULL AND original_end IS NULL AND intended_anchor_kind IS NULL AND intended_start IS NULL AND intended_end IS NULL)",
      ),
    ),
    check(
      'planning_actual',
      sql.raw(
        "(disposition = 'done' AND completed_on IS NOT NULL AND completed_at IS NOT NULL) OR (disposition <> 'done' AND completed_on IS NULL AND completed_at IS NULL)",
      ),
    ),
  ],
);

export const planningMonths = sqliteTable(
  'planning_months',
  {
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    month: text('month').notNull(),
    focus: text('focus').notNull().default(''),
    originalFocus: text('original_focus').notNull().default(''),
    revision: integer('revision').notNull().default(1),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.month] })],
);

export const planningReviews = sqliteTable(
  'planning_reviews',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    periodType: text('period_type', { enum: ['week', 'month'] }).notNull(),
    periodStart: text('period_start').notNull(),
    status: text('status', { enum: ['draft', 'closed'] }).notNull(),
    revision: integer('revision').notNull(),
    snapshotJson: text('snapshot_json').notNull(),
    progressed: text('progressed').notNull(),
    didNot: text('did_not').notNull(),
    change: text('change').notNull(),
    savedAt: text('saved_at').notNull(),
  },
  (t) => [
    uniqueIndex('planning_review_revision').on(
      t.userId,
      t.periodType,
      t.periodStart,
      t.revision,
    ),
  ],
);

export const planningOperations = sqliteTable(
  'planning_operations',
  {
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    operationId: text('operation_id').notNull(),
    action: text('action').notNull(),
    payload: text('payload').notNull(),
    resultJson: text('result_json').notNull(),
    executionId: text('execution_id').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.operationId] })],
);
