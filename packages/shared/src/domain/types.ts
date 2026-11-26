import { z } from 'zod';

export const colors = ['violet', 'blue', 'green', 'orange', 'rose'] as const;
// Demo rows are namespaced with colons; keep IDs URL-safe while accepting them.
const idSchema = z.string().regex(/^[a-zA-Z0-9_.~:-]{1,100}$/);

const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
export { timeSchema as taskTimeSchema };

export const projectWriteSchema = z
  .object({
    id: idSchema,
    name: z.string().trim().min(1).max(60),
    color: z.enum(colors),
    archived: z.boolean().optional(),
    position: z.number().optional(),
  })
  .strict();

const taskFieldsSchema = z
  .object({
    id: idSchema,
    title: z.string().trim().min(1).max(300),
    notes: z.string().max(10000),
    projectId: idSchema.nullable(),
    parentId: idSchema.nullable(),
    date: z.iso.date().nullable(),
    time: timeSchema.nullable(),
    // `end_time` spans a timed block on the same day (plans/03 §1.1). Reads
    // tolerate the field being absent so payloads from pre-`end_time` writers
    // (old mobile binaries, old snapshots) keep parsing; only the write path
    // stays strict about unknown keys.
    end_time: timeSchema.nullish(),
    completedAt: z.iso.datetime().nullable(),
    position: z.number(),
  })
  .strict();

export const taskWriteSchema = taskFieldsSchema.superRefine((task, ctx) => {
  if (task.time && !task.date) {
    ctx.addIssue({
      code: 'custom',
      message: 'A time requires a due date.',
      path: ['time'],
    });
  }
  if (task.end_time && (!task.date || !task.time)) {
    ctx.addIssue({
      code: 'custom',
      message: 'An end time requires a due date and a start time.',
      path: ['end_time'],
    });
  } else if (
    task.date &&
    task.time &&
    task.end_time &&
    task.end_time <= task.time
  ) {
    ctx.addIssue({
      code: 'custom',
      message: 'An end time must come after the start time.',
      path: ['end_time'],
    });
  }
});

export const taskPatchSchema = taskFieldsSchema
  .omit({ id: true })
  .partial()
  .strict();

/** Read tolerance for task resources (plans/05 §4.3): unknown keys from newer
 *  writers are dropped instead of rejected, and a missing `end_time` reads as
 *  undefined so old servers stay parseable until the migration lands. */
export const taskResourceSchema = taskFieldsSchema
  .extend({
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .strip();

/** One place for the schedule pairing rules: a time needs a date, and an end
 *  time needs both. Every write path normalizes through this so queued and
 *  confirmed rows always satisfy the D1 CHECK and the schema refine. */
export function normalizeSchedule<
  T extends {
    date: string | null;
    time: string | null;
    end_time?: string | null;
  },
>(task: T): T {
  const time = task.date ? (task.time ?? null) : null;
  return {
    ...task,
    time,
    end_time: task.date && time ? (task.end_time ?? null) : null,
  };
}

export const weeklyNotePatchSchema = z
  .object({
    plan: z.string().max(10000).optional(),
    review: z.string().max(10000).optional(),
  })
  .strict();

export type Project = {
  id: string;
  name: string;
  color: (typeof colors)[number];
  archived?: boolean;
  position?: number;
};

export type TaskResource = {
  id: string;
  title: string;
  notes: string;
  projectId: string | null;
  parentId: string | null;
  date: string | null;
  time: string | null;
  end_time: string | null;
  completedAt: string | null;
  position: number;
  createdAt: string;
  updatedAt: string;
};

type TaskViewFields = Omit<
  TaskResource,
  'createdAt' | 'updatedAt' | 'completedAt'
> & {
  createdAt: number;
  completedAt: number | null;
  done: boolean;
};

export type TaskSubtask = Pick<TaskViewFields, 'id' | 'title' | 'done'> &
  Partial<Omit<TaskViewFields, 'id' | 'title' | 'done'>>;

export type Task = TaskViewFields & {
  subtasks: TaskSubtask[];
};

export type Workspace = { projects: Project[]; tasks: Task[] };
export type WeeklyNote = {
  weekStart: string;
  plan: string;
  review: string;
  updatedAt: string | null;
};
export type User = { id: string; email: string };
export type View = 'inbox' | 'calendar' | `project:${string}`;
export type Attachment = {
  id: string;
  fileName: string;
  contentType: string;
  size: number;
  createdAt: string;
};
