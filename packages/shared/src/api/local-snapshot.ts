import { z } from 'zod';
import {
  projectWriteSchema,
  noteSchema,
  noteMutation,
  taskPatchSchema,
  taskTimeSchema,
  weeklyNotePatchSchema,
} from '../domain/index';

const row = taskPatchSchema
  .extend({
    id: z.string(),
    title: z.string(),
    done: z.boolean(),
    notes: z.string(),
    projectId: z.string().nullable(),
    parentId: z.string().nullable(),
    date: z.string().nullable(),
    time: z.string().nullable(),
    // A v2 snapshot always stores the field, but readers tolerate it missing
    // so an old web build can still open a v2 payload (plans/05 §4.2).
    end_time: taskTimeSchema.nullish().default(null),
    position: z.number(),
    createdAt: z.number(),
    completedAt: z.number().nullable(),
  })
  .strip();
const project = projectWriteSchema.strip();
const edit = <T extends z.ZodRawShape>(schema: z.ZodObject<T>) =>
  z.object({
    id: z.string(),
    before: schema.optional(),
    after: schema.optional(),
    patch: schema.partial().optional(),
  });
const change = z.object({
  tasks: z.array(edit(row)),
  projects: z.array(edit(project)),
});
const write = z.discriminatedUnion('kind', [
  z.object({
    id: z.string(),
    kind: z.literal('note'),
    draft: noteSchema,
    mutation: noteMutation,
  }),
  z.object({
    id: z.string(),
    kind: z.literal('task-delete'),
    notBefore: z.number(),
    title: z.string(),
    change,
  }),
  z.object({ id: z.string(), kind: z.literal('workspace'), change }),
  z.object({
    id: z.string(),
    kind: z.literal('week'),
    week: z.iso.date(),
    patch: weeklyNotePatchSchema,
  }),
]);

/** The snapshot version every writer emits since the incremental sync cursor.
 *  Task rows kept the v2 shape; only the cursor field was added. */
export const localSnapshotSchema = z.object({
  version: z.union([z.literal(3), z.literal(4)]),
  account: z.string(),
  ready: z.boolean(),
  cursor: z.number().int().nonnegative().nullable(),
  confirmed: z.object({
    tasks: z.array(
      row.extend({
        subtasks: z.array(
          row.partial().required({ id: true, title: true, done: true }),
        ),
      }),
    ),
    projects: z.array(project),
  }),
  hasAttachments: z.record(z.string(), z.boolean()),
  notes: z.array(noteSchema).optional(),
  weeks: z.record(
    z.string(),
    z.object({
      weekStart: z.string(),
      plan: z.string(),
      review: z.string(),
      updatedAt: z.string().nullable(),
    }),
  ),
  queue: z.array(write),
  failures: z.array(z.object({ id: z.string(), message: z.string(), write })),
});

/** The v2 contract, kept so old payloads migrate instead of being rejected. */
const localSnapshotV2Schema = z.object({
  version: z.literal(2),
  account: z.string(),
});

/** The v1 contract, kept so old payloads migrate instead of being rejected. */
const localSnapshotV1Schema = z.object({
  version: z.literal(1),
  account: z.string(),
});
/** Diagnostic helper for tests and debugging: reports why a payload is not a
 *  parseable snapshot. */
export function snapshotIssues(raw: unknown): string[] {
  const issues = localSnapshotSchema.safeParse(withoutLegacyWriting(raw));
  if (issues.success) return [];
  return issues.error.issues.map(
    (issue) => issue.path.join('.') + ': ' + issue.message,
  );
}

/** Adds `end_time: null` to every task row and bumps the version. Queued
 *  write rows keep their shape; missing fields read as null through the
 *  tolerant row schema. Account isolation is checked by the caller. */
type JsonRecord = Record<string, unknown>;
const isRecord = (value: unknown): value is JsonRecord =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

/** Builds that still shipped Writing stored its entries, its ready flag, and
 *  possibly queued entry writes alongside the workspace. Drop all of it before
 *  parsing so the tasks, projects, and weeks still restore. */
function hasLegacyWriting(raw: unknown) {
  if (!isRecord(raw)) return false;
  if ('writing' in raw || 'writingReady' in raw) return true;
  if (
    Array.isArray(raw.queue) &&
    raw.queue.some((item) => isRecord(item) && item.kind === 'writing')
  )
    return true;
  return (
    Array.isArray(raw.failures) &&
    raw.failures.some(
      (item) =>
        isRecord(item) && isRecord(item.write) && item.write.kind === 'writing',
    )
  );
}
function withoutLegacyWriting(raw: unknown): unknown {
  if (!isRecord(raw)) return raw;
  const payload = { ...raw };
  delete payload.writing;
  delete payload.writingReady;
  if (Array.isArray(payload.queue))
    payload.queue = payload.queue.filter(
      (item) => !(isRecord(item) && item.kind === 'writing'),
    );
  if (Array.isArray(payload.failures))
    payload.failures = payload.failures.filter(
      (item) =>
        !(
          isRecord(item) &&
          isRecord(item.write) &&
          item.write.kind === 'writing'
        ),
    );
  return payload;
}

function migrateToCurrent(payload: JsonRecord): JsonRecord {
  const addEndTime = (value: unknown): unknown => {
    if (!isRecord(value)) return value;
    const record = { ...value };
    if (!('end_time' in record)) record.end_time = null;
    if (Array.isArray(record.subtasks))
      record.subtasks = record.subtasks.map(addEndTime);
    return record;
  };
  const confirmed = isRecord(payload.confirmed) ? payload.confirmed : {};
  const confirmedTasks = Array.isArray(confirmed.tasks) ? confirmed.tasks : [];
  const queue = (Array.isArray(payload.queue) ? payload.queue : []).map(
    (item) => {
      if (
        !isRecord(item) ||
        item.kind !== 'workspace' ||
        !isRecord(item.change)
      )
        return item;
      const change = item.change;
      const changeTasks = Array.isArray(change.tasks) ? change.tasks : [];
      return {
        ...item,
        change: {
          ...change,
          tasks: changeTasks.map((edit) => {
            if (!isRecord(edit)) return edit;
            return {
              ...edit,
              ...(edit.before ? { before: addEndTime(edit.before) } : {}),
              ...(edit.after ? { after: addEndTime(edit.after) } : {}),
            };
          }),
        },
      };
    },
  );
  return {
    ...payload,
    version: 3,
    // A pre-cursor snapshot has applied everything up to its last full read,
    // but it cannot name that point, so the first sync takes a fresh full
    // snapshot to establish the cursor before falling back to deltas.
    cursor: null,
    confirmed: { ...confirmed, tasks: confirmedTasks.map(addEndTime) },
    queue,
  };
}

export type SnapshotParse =
  | { ok: true; data: z.infer<typeof localSnapshotSchema>; migrated: boolean }
  | { ok: false };

/** Reads a stored snapshot: v3 directly, v1/v2 migrated in place, anything
 *  else unparsable. `migrated` tells the caller to persist the upgraded
 *  payload. */
export function parseLocalSnapshot(raw: unknown): SnapshotParse {
  const legacy = hasLegacyWriting(raw);
  const payload = withoutLegacyWriting(raw);
  const asCurrent = localSnapshotSchema.safeParse(payload);
  if (asCurrent.success)
    return { ok: true, data: asCurrent.data, migrated: legacy };
  const version = isRecord(payload) ? payload.version : null;
  const legacySchema =
    version === 2
      ? localSnapshotV2Schema
      : version === 1
        ? localSnapshotV1Schema
        : null;
  if (legacySchema && legacySchema.safeParse(payload).success) {
    const migrated = localSnapshotSchema.safeParse(
      migrateToCurrent(payload as Record<string, unknown>),
    );
    if (migrated.success)
      return { ok: true, data: migrated.data, migrated: true };
  }
  return { ok: false };
}
