import type { Attention, Color } from '@/lib/tasks';
import {
  sqliteTable,
  text,
  real,
  integer,
  index,
  type AnySQLiteColumn,
} from 'drizzle-orm/sqlite-core';
export const tasks = sqliteTable(
  'tasks',
  {
    id: text('id').primaryKey(),
    week: text('week').notNull(),
    assignedDate: text('assigned_date'),
    parentId: text('parent_id').references((): AnySQLiteColumn => tasks.id, {
      onDelete: 'cascade',
    }),
    title: text('title').notNull().default(''),
    notes: text('notes').notNull().default(''),
    color: text('color').$type<Color>().notNull().default('none'),
    attention: text('attention').$type<Attention>().notNull().default('next'),
    isCommitment: integer('is_commitment', { mode: 'boolean' })
      .notNull()
      .default(false),
    dueDate: text('due_date'),
    snoozedUntil: text('snoozed_until'),
    position: real('position').notNull().default(0),
    collapsed: integer('collapsed').notNull().default(0),
    completedAt: text('completed_at'),
    completedDate: text('completed_date'),
    revision: integer('revision').notNull().default(0),
    lastMutationId: text('last_mutation_id'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('idx_tasks_week_position').on(table.week, table.position),
    index('idx_tasks_parent').on(table.parentId),
  ],
);

export const weeklyFocus = sqliteTable('weekly_focus', {
  week: text('week').primaryKey(),
  statement: text('statement').notNull().default(''),
  updatedAt: text('updated_at').notNull(),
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

// Keep metadata until R2 deletion succeeds, even when its task has been deleted.
export const taskImages = sqliteTable(
  'task_images',
  {
    id: text('id').primaryKey(),
    taskId: text('task_id').notNull(),
    name: text('name').notNull(),
    mime: text('mime').notNull(),
    size: integer('size').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (table) => [index('idx_task_images_task').on(table.taskId)],
);
