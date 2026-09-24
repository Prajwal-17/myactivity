import type {
  Exception,
  List,
  Preferences,
  Section,
  Series,
  Task,
  TaskImage,
  Tombstone,
} from '@/lib/core/types';
import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  real,
  sqliteTable,
  text,
} from 'drizzle-orm/sqlite-core';

const columns = () => ({
  id: text('id').primaryKey(),
  revision: integer('revision').notNull(),
  updatedAt: text('updated_at').notNull(),
  deletedAt: text('deleted_at'),
});

export const tasks = sqliteTable(
  'tasks',
  {
    ...columns(),
    data: text('data', { mode: 'json' }).$type<Task>().notNull(),
    listId: text('list_id').notNull(),
    sectionId: text('section_id'),
    parentId: text('parent_id'),
    plannedDate: text('planned_date'),
    plannedTime: text('planned_time'),
    timezone: text('timezone').notNull(),
    status: text('status').notNull(),
    position: real('position').notNull(),
    seriesId: text('series_id'),
  },
  (t) => [
    index('tasks_date').on(t.plannedDate),
    index('tasks_parent').on(t.parentId),
    index('tasks_list').on(t.listId),
    check('tasks_data_valid', sql.raw('json_valid(data)')),
    check(
      'tasks_status_valid',
      sql.raw("status IN ('open', 'completed', 'wont-do')"),
    ),
    check(
      'tasks_time_requires_date',
      sql.raw('planned_time IS NULL OR planned_date IS NOT NULL'),
    ),
  ],
);
export const lists = sqliteTable(
  'lists',
  {
    ...columns(),
    data: text('data', { mode: 'json' }).$type<List>().notNull(),
  },
  () => [check('lists_data_valid', sql.raw('json_valid(data)'))],
);
export const sections = sqliteTable(
  'sections',
  {
    ...columns(),
    data: text('data', { mode: 'json' }).$type<Section>().notNull(),
  },
  () => [check('sections_data_valid', sql.raw('json_valid(data)'))],
);
export const series = sqliteTable(
  'series',
  {
    ...columns(),
    data: text('data', { mode: 'json' }).$type<Series>().notNull(),
  },
  () => [check('series_data_valid', sql.raw('json_valid(data)'))],
);
export const exceptions = sqliteTable(
  'exceptions',
  {
    ...columns(),
    data: text('data', { mode: 'json' }).$type<Exception>().notNull(),
  },
  () => [check('exceptions_data_valid', sql.raw('json_valid(data)'))],
);
export const images = sqliteTable(
  'images',
  {
    ...columns(),
    data: text('data', { mode: 'json' }).$type<TaskImage>().notNull(),
  },
  () => [check('images_data_valid', sql.raw('json_valid(data)'))],
);
export const preferences = sqliteTable(
  'preferences',
  {
    ...columns(),
    data: text('data', { mode: 'json' }).$type<Preferences>().notNull(),
  },
  () => [check('preferences_data_valid', sql.raw('json_valid(data)'))],
);
export const tombstones = sqliteTable(
  'tombstones',
  {
    ...columns(),
    data: text('data', { mode: 'json' }).$type<Tombstone>().notNull(),
  },
  () => [check('tombstones_data_valid', sql.raw('json_valid(data)'))],
);
export const mutationReceipts = sqliteTable('mutation_receipts', {
  id: text('id').primaryKey(),
  digest: text('digest').notNull(),
  revision: integer('revision').notNull(),
  createdAt: text('created_at').notNull(),
});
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
  (table) => [index('idx_account_user').on(table.userId)],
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

export const stateMeta = sqliteTable(
  'state_meta',
  {
    id: integer('id').primaryKey(),
    revision: integer('revision').notNull(),
    version: integer('version').notNull(),
  },
  () => [
    check('state_meta_id_valid', sql.raw('id = 1')),
    check('state_meta_version_valid', sql.raw('version = 2')),
  ],
);

export const mutationGuard = sqliteTable(
  'mutation_guard',
  { ok: integer('ok').notNull() },
  () => [check('mutation_guard_ok', sql.raw('ok = 1'))],
);

export const threadWorkspaces = sqliteTable(
  'thread_workspaces',
  {
    userId: text('user_id').primaryKey(),
    body: text('body').notNull(),
    revision: integer('revision').notNull().default(0),
    sidebarCollapsed: integer('sidebar_collapsed', { mode: 'boolean' })
      .notNull()
      .default(false),
    layout: text('layout', { enum: ['list', 'board'] })
      .notNull()
      .default('list'),
  },
  (table) => [
    check('thread_workspaces_body_valid', sql.raw('json_valid(body)')),
  ],
);
