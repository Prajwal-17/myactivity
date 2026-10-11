import { readFile } from 'node:fs/promises';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { resolve } from 'node:path';
import { getDb } from '../db/index';

export const migrationPaths = [
  'drizzle/0000_yellow_malice.sql',
  'drizzle/0001_cool_pretty_boy.sql',
  'drizzle/0002_calendar_journal.sql',
];

class TestStatement {
  values: SQLInputValue[] = [];
  constructor(
    public database: DatabaseSync,
    public sql: string,
  ) {}
  bind(...values: SQLInputValue[]) {
    if (values.length > 100)
      throw new Error('D1 allows at most 100 bound parameters per statement');
    this.values = values;
    return this;
  }
  async first() {
    return this.database.prepare(this.sql).get(...this.values) ?? null;
  }
  async all() {
    return { results: this.database.prepare(this.sql).all(...this.values) };
  }
  async raw() {
    return this.database
      .prepare(this.sql)
      .all(...this.values)
      .map((row) => Object.values(row));
  }
  async run() {
    const result = this.database.prepare(this.sql).run(...this.values);
    return { meta: { changes: Number(result.changes) } };
  }
}

export class TestD1 {
  beforeBatch: (() => void) | null = null;
  failAt: number | null = null;
  constructor(public database: DatabaseSync) {}
  prepare(sql: string) {
    return new TestStatement(this.database, sql);
  }
  async batch(statements: TestStatement[]) {
    const before = this.beforeBatch;
    this.beforeBatch = null;
    before?.();
    this.database.exec('BEGIN');
    try {
      const results = [];
      for (const [index, statement] of statements.entries()) {
        if (this.failAt === index)
          throw new Error('Simulated D1 transaction failure');
        const result = this.database
          .prepare(statement.sql)
          .run(...statement.values);
        results.push({ meta: { changes: Number(result.changes) } });
      }
      this.database.exec('COMMIT');
      return results;
    } catch (error) {
      this.database.exec('ROLLBACK');
      throw error;
    }
  }
}

export async function createDatabase() {
  const database = new DatabaseSync(':memory:');
  database.exec('PRAGMA foreign_keys = ON');
  for (const path of migrationPaths)
    database.exec(await readFile(resolve(process.cwd(), path), 'utf8'));
  const binding = new TestD1(database);
  const db = getDb(binding as unknown as D1Database);
  return { database, db, binding };
}

export function addUser(database: DatabaseSync, id: string, email: string) {
  const now = Date.now();
  database
    .prepare(
      'INSERT INTO user (id, name, email, email_verified, image, created_at, updated_at) VALUES (?, ?, ?, 1, NULL, ?, ?)',
    )
    .run(id, id, email, now, now);
}
