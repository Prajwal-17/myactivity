import { readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { resolve } from 'node:path';
import { defineConfig } from 'drizzle-kit';

const localD1Directory = resolve(
  '.wrangler/state/v3/d1/miniflare-D1DatabaseObject',
);

const applicationTables = [
  'account',
  'exceptions',
  'images',
  'lists',
  'mutation_guard',
  'mutation_receipts',
  'preferences',
  'rate_limit',
  'sections',
  'series',
  'session',
  'state_meta',
  'tasks',
  'thread_workspaces',
  'tombstones',
  'user',
  'verification',
];

function matchesApplicationSchema(databasePath: string) {
  let database: DatabaseSync | undefined;

  try {
    database = new DatabaseSync(databasePath, { readOnly: true });
    const tables = new Set(
      database
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
        .all()
        .map((row) => (row as { name: string }).name),
    );

    return applicationTables.every((table) => tables.has(table));
  } catch {
    return false;
  } finally {
    database?.close();
  }
}

function findLocalD1Database() {
  const overridePath = process.env.DRIZZLE_STUDIO_DATABASE_PATH;
  if (overridePath) {
    return resolve(overridePath);
  }

  let candidates: string[];
  try {
    candidates = readdirSync(localD1Directory)
      .filter((file) => file.endsWith('.sqlite') && file !== 'metadata.sqlite')
      .map((file) => resolve(localD1Directory, file))
      .filter(matchesApplicationSchema);
  } catch {
    candidates = [];
  }

  if (candidates.length === 1) {
    return candidates[0];
  }

  if (candidates.length === 0) {
    throw new Error(
      'Could not find the local D1 database for this app. Run `pnpm db:local` first to initialize it.',
    );
  }

  throw new Error(
    `Found multiple matching local D1 databases. Set DRIZZLE_STUDIO_DATABASE_PATH to the SQLite file you want to inspect:\n${candidates.join('\n')}`,
  );
}

export default defineConfig({
  schema: './db/schema.ts',
  dialect: 'sqlite',
  dbCredentials: {
    url: findLocalD1Database(),
  },
});
