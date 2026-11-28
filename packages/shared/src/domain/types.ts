import { z } from 'zod';

export const colors = ['violet', 'blue', 'green', 'orange', 'rose'] as const;
// Demo rows are namespaced with colons; keep IDs URL-safe while accepting them.
const idSchema = z.string().regex(/^[a-zA-Z0-9_.~:-]{1,100}$/);

const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
export { timeSchema as taskTimeSchema };

/** Writers serialize instants canonically (`new Date().toISOString()`:
 *  `YYYY-MM-DDTHH:MM:SS[.fff…]Z`). Persisted rows from older versions can
 *  still hold compatible forms — date-only UTC, SQLite's space-separated UTC
 *  text, or an explicit `±HH:MM` offset — so READ schemas normalize those to the
 *  canonical Z form instead of failing the whole workspace load. Write
 *  schemas keep the canonical datetime so every new row stays uniform. */
const instantPattern =
  /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2}):(\d{2})(\.\d+)?(Z|[+-]\d{2}:[0-5]\d)?$/;

/** Normalizes compatible timestamp forms to the canonical instant, or null
 *  when the value is not one. Shared with the server so API responses emit
 *  canonical bytes for every client, not just this web build's parser. */
export function canonicalInstantOrNull(value: string): string | null {
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const match = instantPattern.exec(dateOnly ? `${value}T00:00:00Z` : value);
  if (!match) return null;
  const [, year, month, day, hour, minute, second, fraction, offset] = match;
  // Date.UTC otherwise silently rolls invalid calendar dates into another month.
  const calendarDate = new Date(`${year}-${month}-${day}T00:00:00.000Z`);
  if (
    Number.isNaN(calendarDate.getTime()) ||
    calendarDate.toISOString().slice(0, 10) !== `${year}-${month}-${day}` ||
    Number(hour) > 23 ||
    Number(minute) > 59 ||
    Number(second) > 59 ||
    (offset && offset !== 'Z' && Number(offset.slice(1, 3)) > 23)
  )
    return null;
  // Without an offset the text is UTC (the D1/SQLite convention); with one,
  // the instant is the wall time minus that offset. Fractions carry at most
  // millisecond precision, matching `toISOString`.
  const wall = Date.UTC(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
    Number(second),
    fraction ? Number(fraction.slice(1, 4).padEnd(3, '0')) : 0,
  );
  const minutes = offset
    ? Number(offset.slice(1, 3)) * 60 + Number(offset.slice(4, 6))
    : 0;
  const instant =
    wall - (offset?.startsWith('-') ? -minutes : minutes) * 60_000;
  return new Date(instant).toISOString();
}

export const instantSchema = z.iso.datetime();
export const instantReadSchema = z.string().transform((value, ctx) => {
  const canonical = canonicalInstantOrNull(value);
  if (canonical === null) {
    // The rejection carries a digit-masked shape (e.g. `9999-99-99 99:99:99`)
    // so an unexpected persisted form stays diagnosable without exposing any
    // stored content.
    const fingerprint = value
      .slice(0, 40)
      .replace(/\d/g, '9')
      .concat(value.length > 40 ? '…' : '');
    ctx.addIssue({
      code: 'invalid_format',
      format: 'datetime',
      message: `Invalid ISO datetime (received ${fingerprint})`,
      input: value,
    });
    return z.NEVER;
  }
  return canonical;
});

export const projectWriteSchema = z
  .object({
    id: idSchema,
    name: z.string().trim().min(1).max(60),
    color: z.enum(colors),
    archived: z.boolean().optional(),
    position: z.number().optional(),
  })
  .strict();

export const dayParts = ['morning', 'afternoon', 'evening'] as const;
export type DayPart = (typeof dayParts)[number];

const taskFieldsSchema = z
  .object({
    id: idSchema,
    title: z.string().trim().min(1).max(300),
    notes: z.string().max(10000),
    projectId: idSchema.nullable(),
    parentId: idSchema.nullable(),
    date: z.iso.date().nullable(),
    dayPart: z.enum(dayParts).nullish(),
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
  if (task.dayPart && !task.date) {
    ctx.addIssue({
      code: 'custom',
      message: 'A day part requires a due date.',
      path: ['dayPart'],
    });
  }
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
    // Read tolerance for timestamps too: historical rows keep parsing and
    // land in the canonical form the view model expects.
    createdAt: instantReadSchema,
    updatedAt: instantReadSchema,
    completedAt: instantReadSchema.nullable(),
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
    dayPart?: DayPart | null;
  },
>(task: T): T {
  const time = task.date ? (task.time ?? null) : null;
  return {
    ...task,
    ...(task.dayPart !== undefined
      ? { dayPart: task.date ? task.dayPart : null }
      : {}),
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
  dayPart?: DayPart | null;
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
