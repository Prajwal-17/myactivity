import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';
import type {
  Task,
  List,
  Section,
  Series,
  Exception,
  TaskImage,
  Preferences,
  Tombstone,
} from '@/lib/core/types';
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
    position: integer('position').notNull(),
    seriesId: text('series_id'),
  },
  (t) => [
    index('tasks_date').on(t.plannedDate),
    index('tasks_parent').on(t.parentId),
    index('tasks_list').on(t.listId),
  ],
);
export const lists = sqliteTable('lists', {
  ...columns(),
  data: text('data', { mode: 'json' }).$type<List>().notNull(),
});
export const sections = sqliteTable('sections', {
  ...columns(),
  data: text('data', { mode: 'json' }).$type<Section>().notNull(),
});
export const series = sqliteTable('series', {
  ...columns(),
  data: text('data', { mode: 'json' }).$type<Series>().notNull(),
});
export const exceptions = sqliteTable('exceptions', {
  ...columns(),
  data: text('data', { mode: 'json' }).$type<Exception>().notNull(),
});
export const images = sqliteTable('images', {
  ...columns(),
  data: text('data', { mode: 'json' }).$type<TaskImage>().notNull(),
});
export const preferences = sqliteTable('preferences', {
  ...columns(),
  data: text('data', { mode: 'json' }).$type<Preferences>().notNull(),
});
export const tombstones = sqliteTable('tombstones', {
  ...columns(),
  data: text('data', { mode: 'json' }).$type<Tombstone>().notNull(),
});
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

export const threadWorkspaces = sqliteTable('thread_workspaces', {
  userId: text('user_id').primaryKey(),
  body: text('body').notNull(),
  revision: integer('revision').notNull().default(0),
  sidebarCollapsed: integer('sidebar_collapsed', { mode: 'boolean' }).notNull().default(false),
  layout: text('layout', { enum: ['list', 'board'] }).notNull().default('list'),
});

export const threadDemoSessions = sqliteTable('thread_demo_sessions', {
  tokenHash: text('token_hash').primaryKey(),
  userId: text('user_id').notNull(),
  expiresAt: integer('expires_at').notNull(),
}, table => [index('thread_demo_sessions_expires').on(table.expiresAt)]);
