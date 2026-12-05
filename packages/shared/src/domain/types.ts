import { z } from 'zod';
import {
  colors,
  MAX_PROJECT_NAME_LENGTH,
  MAX_TASK_NOTES_LENGTH,
  MAX_TASK_TITLE_LENGTH,
  projectDescriptionLimit,
  trashListDestinations,
} from './constants';

export { colors, projectDescriptionLimit } from './constants';

// Demo rows are namespaced with colons; keep IDs URL-safe while accepting them.
const idSchema = z.string().regex(/^[a-zA-Z0-9_.~:-]{1,100}$/);

export const maxProjectHeadings = 64;
const projectHeadingSchema = z.strictObject({
  id: idSchema,
  name: z.string().trim().min(1).max(MAX_PROJECT_NAME_LENGTH),
});
export type ProjectHeading = z.infer<typeof projectHeadingSchema>;

export const projectWriteSchema = z
  .object({
    id: idSchema,
    name: z.string().trim().min(1).max(MAX_PROJECT_NAME_LENGTH),
    description: z.string().trim().max(projectDescriptionLimit).optional(),
    color: z.enum(colors),
    archived: z.boolean().optional(),
    position: z.number().optional(),
    headings: z
      .array(projectHeadingSchema)
      .max(maxProjectHeadings)
      .refine(
        (headings) =>
          new Set(headings.map(({ id }) => id)).size === headings.length,
      )
      .optional(),
  })
  .strict();

const taskFieldsSchema = z
  .object({
    id: idSchema,
    title: z.string().trim().min(1).max(MAX_TASK_TITLE_LENGTH),
    notes: z.string().max(MAX_TASK_NOTES_LENGTH),
    projectId: idSchema.nullable(),
    parentId: idSchema.nullable(),
    headingId: idSchema.nullish(),
    date: z.iso.date().nullable(),
    undatedList: z.enum(['anytime', 'someday']).nullish(),
    time: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
      .nullable(),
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
});

export const taskPatchSchema = taskFieldsSchema
  .omit({ id: true })
  .partial()
  .strict();

export type Project = {
  id: string;
  name: string;
  description?: string;
  color: (typeof colors)[number];
  archived?: boolean;
  position?: number;
  headings?: ProjectHeading[];
};

export type TaskResource = {
  id: string;
  title: string;
  notes: string;
  projectId: string | null;
  parentId: string | null;
  headingId?: string | null;
  date: string | null;
  undatedList?: 'anytime' | 'someday' | null;
  time: string | null;
  completedAt: string | null;
  position: number;
  createdAt: string;
  updatedAt: string;
};

export type TrashedTaskResource = TaskResource & { deletedAt: string | null };

export type TrashDestination =
  | { destination: (typeof trashListDestinations)[number] }
  | { destination: 'project'; projectId: string };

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
export const userSchema = z.object({ id: z.string(), email: z.string() });
export type User = z.infer<typeof userSchema>;
export type View = 'inbox' | 'upcoming' | `project:${string}`;
export type Attachment = {
  id: string;
  fileName: string;
  contentType: string;
  size: number;
  createdAt: string;
};
