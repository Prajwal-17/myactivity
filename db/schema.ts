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
    parentId: text('parent_id').references((): AnySQLiteColumn => tasks.id, {
      onDelete: 'cascade',
    }),
    title: text('title').notNull().default(''),
    notes: text('notes').notNull().default(''),
    color: text('color').notNull().default('none'),
    position: real('position').notNull().default(0),
    collapsed: integer('collapsed').notNull().default(0),
    completedAt: text('completed_at'),
    completedDate: text('completed_date'),
    revision: integer('revision').notNull().default(0),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('idx_tasks_week_position').on(table.week, table.position),
    index('idx_tasks_parent').on(table.parentId),
  ],
);
