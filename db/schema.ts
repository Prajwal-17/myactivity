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

const journalOwner = () =>
  text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' });
const journalTimes = () => ({
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});
const journalRevision = () => integer('revision').notNull().default(1);

export const journalWeeks = sqliteTable(
  'journal_weeks',
  {
    userId: journalOwner(),
    weekStart: text('week_start').notNull(),
    intentionsSetAt: text('intentions_set_at'),
    originalIntentionsJson: text('original_intentions_json')
      .notNull()
      .default('{}'),
    revision: integer('revision').notNull().default(0),
    ...journalTimes(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.weekStart] }),
    check(
      'journal_weeks_originals_json',
      sql.raw(
        'json_valid(original_intentions_json) AND length(original_intentions_json) <= 100000',
      ),
    ),
    check('journal_weeks_revision', sql.raw('revision >= 0')),
  ],
);

export const curiosityItems = sqliteTable(
  'curiosity_items',
  {
    id: text('id').primaryKey(),
    userId: journalOwner(),
    question: text('question').notNull(),
    note: text('note').notNull().default(''),
    position: real('position').notNull().default(0),
    archivedAt: text('archived_at'),
    revision: journalRevision(),
    ...journalTimes(),
  },
  (t) => [
    index('curiosity_owner_position').on(t.userId, t.position),
    check(
      'curiosity_question_length',
      sql.raw('length(trim(question)) BETWEEN 1 AND 300'),
    ),
  ],
);

export const journalOutcomes = sqliteTable(
  'journal_outcomes',
  {
    id: text('id').primaryKey(),
    userId: journalOwner(),
    weekStart: text('week_start').notNull(),
    lineageId: text('lineage_id').notNull(),
    sourceId: text('source_id'),
    successorId: text('successor_id'),
    title: text('title').notNull(),
    note: text('note').notNull().default(''),
    position: real('position').notNull().default(0),
    state: text('state', {
      enum: ['intended', 'achieved', 'carried', 'dropped'],
    })
      .notNull()
      .default('intended'),
    sourceCuriosityId: text('source_curiosity_id').references(
      () => curiosityItems.id,
      { onDelete: 'set null' },
    ),
    sourceQuestion: text('source_question'),
    revision: journalRevision(),
    ...journalTimes(),
  },
  (t) => [
    index('journal_outcomes_owner_week').on(t.userId, t.weekStart, t.position),
    index('journal_outcomes_lineage').on(t.userId, t.lineageId),
    uniqueIndex('journal_outcomes_source_unique').on(t.userId, t.sourceId),
    check(
      'journal_outcomes_state',
      sql.raw("state IN ('intended', 'achieved', 'carried', 'dropped')"),
    ),
    check(
      'journal_outcomes_title_length',
      sql.raw('length(trim(title)) BETWEEN 1 AND 300'),
    ),
  ],
);

export const journalDayNotes = sqliteTable(
  'journal_day_notes',
  {
    id: text('id').primaryKey(),
    userId: journalOwner(),
    weekStart: text('week_start').notNull(),
    lineageId: text('lineage_id').notNull(),
    sourceId: text('source_id'),
    successorId: text('successor_id'),
    originalTitle: text('original_title').notNull(),
    originalDate: text('original_date').notNull(),
    title: text('title').notNull(),
    date: text('date').notNull(),
    body: text('body').notNull().default(''),
    outcomeId: text('outcome_id').references(() => journalOutcomes.id, {
      onDelete: 'set null',
    }),
    position: real('position').notNull().default(0),
    state: text('state', { enum: ['open', 'fulfilled', 'carried', 'dropped'] })
      .notNull()
      .default('open'),
    revision: journalRevision(),
    ...journalTimes(),
  },
  (t) => [
    index('journal_notes_owner_week').on(t.userId, t.weekStart, t.position),
    index('journal_notes_owner_original_date').on(t.userId, t.originalDate),
    index('journal_notes_owner_current_date').on(t.userId, t.date),
    uniqueIndex('journal_notes_source_unique').on(t.userId, t.sourceId),
    check(
      'journal_notes_state',
      sql.raw("state IN ('open', 'fulfilled', 'carried', 'dropped')"),
    ),
    check(
      'journal_notes_title_length',
      sql.raw('length(trim(title)) BETWEEN 1 AND 300'),
    ),
  ],
);

export const journalRecords = sqliteTable(
  'journal_records',
  {
    id: text('id').primaryKey(),
    userId: journalOwner(),
    kind: text('kind', {
      enum: ['progress', 'accomplishment', 'achievement'],
    }).notNull(),
    actualDate: text('actual_date').notNull(),
    title: text('title').notNull(),
    detail: text('detail').notNull().default(''),
    outcomeId: text('outcome_id').references(() => journalOutcomes.id, {
      onDelete: 'set null',
    }),
    dayNoteId: text('day_note_id').references(() => journalDayNotes.id, {
      onDelete: 'set null',
    }),
    sourceTaskId: text('source_task_id').references(() => tasks.id, {
      onDelete: 'set null',
    }),
    sourceKey: text('source_key'),
    withdrawnAt: text('withdrawn_at'),
    revision: journalRevision(),
    ...journalTimes(),
  },
  (t) => [
    index('journal_records_owner_actual_date').on(t.userId, t.actualDate),
    index('journal_records_owner_outcome').on(t.userId, t.outcomeId),
    index('journal_records_owner_note').on(t.userId, t.dayNoteId),
    uniqueIndex('journal_records_source_key_unique').on(t.userId, t.sourceKey),
    uniqueIndex('journal_records_active_achievement')
      .on(t.userId, t.outcomeId)
      .where(sql.raw("kind = 'achievement' AND withdrawn_at IS NULL")),
    check(
      'journal_records_kind',
      sql.raw("kind IN ('progress', 'accomplishment', 'achievement')"),
    ),
    check(
      'journal_records_title_length',
      sql.raw('length(trim(title)) BETWEEN 1 AND 300'),
    ),
  ],
);

export const journalMonths = sqliteTable(
  'journal_months',
  {
    userId: journalOwner(),
    month: text('month').notNull(),
    focus: text('focus').notNull().default(''),
    note: text('note').notNull().default(''),
    originalFocus: text('original_focus'),
    revision: journalRevision(),
    ...journalTimes(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.month] })],
);

export const journalReviews = sqliteTable(
  'journal_reviews',
  {
    id: text('id').primaryKey(),
    userId: journalOwner(),
    periodType: text('period_type', { enum: ['week', 'month'] }).notNull(),
    periodStart: text('period_start').notNull(),
    status: text('status', { enum: ['draft', 'closed'] }).notNull(),
    revision: journalRevision(),
    snapshotJson: text('snapshot_json').notNull(),
    progressed: text('progressed').notNull().default(''),
    didNot: text('did_not').notNull().default(''),
    change: text('change').notNull().default(''),
    savedAt: text('saved_at').notNull(),
  },
  (t) => [
    uniqueIndex('journal_reviews_owner_period_revision').on(
      t.userId,
      t.periodType,
      t.periodStart,
      t.revision,
    ),
    check(
      'journal_reviews_period',
      sql.raw("period_type IN ('week', 'month')"),
    ),
    check('journal_reviews_status', sql.raw("status IN ('draft', 'closed')")),
    check(
      'journal_reviews_snapshot_json',
      sql.raw('json_valid(snapshot_json) AND length(snapshot_json) <= 1000000'),
    ),
  ],
);

export const journalOperations = sqliteTable(
  'journal_operations',
  {
    userId: journalOwner(),
    operationId: text('operation_id').notNull(),
    action: text('action').notNull(),
    requestJson: text('request_json').notNull(),
    resultJson: text('result_json').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.operationId] }),
    check(
      'journal_operations_result_json',
      sql.raw('json_valid(result_json) AND length(result_json) <= 1000000'),
    ),
  ],
);
