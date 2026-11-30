import { z } from 'zod';
import { projectWriteSchema, taskPatchSchema } from '../domain/index';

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
  tasks: z.array(edit(row).extend({ restore: z.boolean().optional() })),
  projects: z.array(edit(project)),
});
const write = z.object({
  id: z.string(),
  kind: z.literal('workspace'),
  change,
});

function withoutRetiredWrites(value: unknown, failed = false) {
  if (!Array.isArray(value)) return value;
  return value.filter((entry) => {
    const kind = (failed ? entry?.write : entry)?.kind;
    return kind !== 'week' && kind !== 'writing';
  });
}

export const localSnapshotSchema = z.object({
  version: z.literal(1),
  account: z.string(),
  ready: z.boolean(),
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
  queue: z.preprocess((value) => withoutRetiredWrites(value), z.array(write)),
  failures: z.preprocess(
    (value) => withoutRetiredWrites(value, true),
    z.array(z.object({ id: z.string(), message: z.string(), write })),
  ),
});

// Remote data can be fetched again. The account and both outbox lists must
// still pass validation before any part of the snapshot can be recovered.
export const recoverableSnapshotSchema = localSnapshotSchema.extend({
  ready: z.unknown().transform(() => false),
  confirmed: localSnapshotSchema.shape.confirmed.catch({
    tasks: [],
    projects: [],
  }),
  hasAttachments: localSnapshotSchema.shape.hasAttachments.catch({}),
});
