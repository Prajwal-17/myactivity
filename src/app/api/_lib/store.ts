import { applyCommand, checkExpected, DomainError } from '@/lib/core/engine';
import {
  emptySnapshot,
  type Change,
  type EntityName,
  type Operation,
  type Snapshot,
  type Task,
} from '@/lib/core/types';
import { ApiError } from './http';
const tables: EntityName[] = [
  'lists',
  'sections',
  'tasks',
  'series',
  'exceptions',
  'images',
  'preferences',
  'tombstones',
];
export async function readSnapshot(db: D1Database): Promise<Snapshot> {
  // One batch gives the metadata and entity reads a consistent snapshot.
  const results = await db.batch(
    [
      { sql: 'SELECT revision,version FROM state_meta WHERE id=1' },
      ...tables.map((table) => ({ sql: `SELECT data FROM ${table}` })),
    ].map((q) => db.prepare(q.sql)),
  );
  const state = emptySnapshot();
  const meta = results[0].results[0] as { revision: number; version: number };
  if (meta?.version !== 2)
    throw new ApiError(409, 'Database version mismatch. Reload the app.');
  state.revision = meta.revision;
  for (const [index, entity] of tables.entries()) {
    const rows = results[index + 1].results as { data: string }[];
    if (rows.length || !['lists', 'preferences'].includes(entity))
      Object.assign(state, { [entity]: rows.map((r) => JSON.parse(r.data)) });
  }
  return state;
}
export function writeChange(
  db: D1Database,
  change: Change,
): D1PreparedStatement {
  const v = change.value;
  const columns = ['id', 'data', 'revision', 'updated_at', 'deleted_at'];
  const values: (string | number | null)[] = [
    v.id,
    JSON.stringify(v),
    v.revision,
    v.updatedAt,
    v.deletedAt,
  ];
  if (change.entity === 'tasks') {
    const t = v as Task;
    columns.push(
      'list_id',
      'section_id',
      'parent_id',
      'planned_date',
      'planned_time',
      'timezone',
      'status',
      'position',
      'series_id',
    );
    values.push(
      t.listId,
      t.sectionId,
      t.parentId,
      t.plannedDate,
      t.plannedTime,
      t.timezone,
      t.status,
      t.position,
      t.seriesId,
    );
  }
  return db
    .prepare(
      `INSERT INTO ${change.entity} (${columns.join(',')}) VALUES (${columns.map(() => '?').join(',')}) ON CONFLICT(id) DO UPDATE SET ${columns
        .slice(1)
        .map((c) => `${c}=excluded.${c}`)
        .join(',')}`,
    )
    .bind(...values);
}
export async function mutate(db: D1Database, operation: Operation) {
  if (
    operation.version !== 2 ||
    !/^[a-zA-Z0-9-]{1,80}$/.test(operation.id) ||
    !operation.command ||
    !operation.expected ||
    !Number.isFinite(Date.parse(operation.at))
  )
    throw new ApiError(400, 'Invalid versioned operation.');
  const digest = [
    ...new Uint8Array(
      await crypto.subtle.digest(
        'SHA-256',
        new TextEncoder().encode(JSON.stringify(operation)),
      ),
    ),
  ]
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('');
  const receipt = await db
    .prepare('SELECT digest FROM mutation_receipts WHERE id=?')
    .bind(operation.id)
    .first<{ digest: string }>();
  if (receipt) {
    if (receipt.digest !== digest)
      throw new ApiError(
        409,
        'This mutation ID was already used for different changes.',
      );
    return { snapshot: await readSnapshot(db), duplicate: true };
  }
  const current = await readSnapshot(db);
  for (const [key, expected] of Object.entries(operation.expected)) {
    const separator = key.indexOf('/');
    const entity = key.slice(0, separator) as EntityName;
    const id = key.slice(separator + 1);
    if (!tables.includes(entity))
      throw new ApiError(400, 'Invalid revision check.');
    const actual = current[entity].find((v) => v.id === id)?.revision ?? null;
    if (actual !== expected) return { conflict: true, snapshot: current };
  }
  let result;
  try {
    result = applyCommand(
      current,
      operation.command,
      operation.at,
      operation.id,
    );
  } catch (error) {
    if (error instanceof DomainError) throw new ApiError(400, error.message);
    throw new ApiError(400, 'Invalid operation.');
  }
  if (!checkExpected(operation, result.changes))
    return { conflict: true, snapshot: current };
  const statements = [
    db
      .prepare(
        'UPDATE state_meta SET revision=revision+1 WHERE id=1 AND revision=?',
      )
      .bind(current.revision),
    // A failed compare-and-swap must throw, not merely affect zero rows.
    // The CHECK failure rolls back the ENTIRE D1 batch, including parent/children.
    db.prepare(
      'INSERT INTO mutation_guard(ok) VALUES(CASE WHEN changes()=1 THEN 1 ELSE 0 END)',
    ),
    db.prepare('DELETE FROM mutation_guard'),
    ...result.changes.map((change) => writeChange(db, change)),
    db
      .prepare(
        'INSERT INTO mutation_receipts(id,digest,revision,created_at) VALUES(?,?,?,?)',
      )
      .bind(
        operation.id,
        digest,
        current.revision + 1,
        new Date().toISOString(),
      ),
  ];
  try {
    await db.batch(statements);
  } catch (error) {
    const retried = await db
      .prepare('SELECT digest FROM mutation_receipts WHERE id=?')
      .bind(operation.id)
      .first<{ digest: string }>();
    if (retried?.digest === digest)
      return { snapshot: await readSnapshot(db), duplicate: true };
    if (/CHECK constraint|UNIQUE constraint/.test(String(error)))
      return { conflict: true, snapshot: await readSnapshot(db) };
    throw error;
  }
  return { snapshot: await readSnapshot(db), duplicate: false };
}
