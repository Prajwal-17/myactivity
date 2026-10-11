import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';

class Statement {
  values: unknown[] = [];
  constructor(
    readonly database: DatabaseSync,
    readonly sql: string,
  ) {}
  bind(...values: unknown[]) {
    this.values = values;
    return this;
  }
  async first() {
    return (
      this.database.prepare(this.sql).get(...(this.values as any[])) ?? null
    );
  }
  async all() {
    return {
      results: this.database.prepare(this.sql).all(...(this.values as any[])),
    };
  }
  async run() {
    return {
      meta: {
        changes: Number(
          this.database.prepare(this.sql).run(...(this.values as any[]))
            .changes,
        ),
      },
    };
  }
}
class TestD1 {
  constructor(readonly database: DatabaseSync) {}
  prepare(sql: string) {
    return new Statement(this.database, sql);
  }
  async batch(statements: Statement[]) {
    this.database.exec('BEGIN');
    try {
      const result = statements.map((s) => ({
        meta: {
          changes: Number(
            this.database.prepare(s.sql).run(...(s.values as any[])).changes,
          ),
        },
      }));
      this.database.exec('COMMIT');
      return result;
    } catch (error) {
      this.database.exec('ROLLBACK');
      throw error;
    }
  }
}
export function fixture() {
  const database = new DatabaseSync(':memory:');
  database.exec('PRAGMA foreign_keys = ON');
  for (const migration of [
    '0000_yellow_malice',
    '0001_cool_pretty_boy',
    '0002_calendar_board',
  ])
    database.exec(readFileSync('drizzle/' + migration + '.sql', 'utf8'));
  for (const owner of ['alice', 'bob'])
    database
      .prepare(
        'INSERT INTO user (id,name,email,email_verified,created_at,updated_at) VALUES (?,?,?,1,0,0)',
      )
      .run(owner, owner, owner + '@example.com');
  return { database, db: new TestD1(database) as unknown as D1Database };
}
