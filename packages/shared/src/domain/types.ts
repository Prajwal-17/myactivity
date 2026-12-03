import { z } from 'zod';

export const colors = ['violet', 'blue', 'green', 'orange', 'rose'] as const;
export const projectDescriptionLimit = 10000;
// Demo rows are namespaced with colons; keep IDs URL-safe while accepting them.
const idSchema = z.string().regex(/^[a-zA-Z0-9_.~:-]{1,100}$/);

export const projectWriteSchema = z
  .object({
    id: idSchema,
    name: z.string().trim().min(1).max(60),
    description: z.string().trim().max(projectDescriptionLimit).optional(),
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
};

export type TaskResource = {
  id: string;
  title: string;
  notes: string;
  projectId: string | null;
  parentId: string | null;
  date: string | null;
  time: string | null;
  completedAt: string | null;
  position: number;
  createdAt: string;
  updatedAt: string;
};

export type TrashedTaskResource = TaskResource & { deletedAt: string | null };

export type TrashDestination =
  | { destination: 'inbox' | 'today' | 'upcoming' | 'anytime' | 'someday' }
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
export type User = { id: string; email: string };
export type View = 'inbox' | 'upcoming' | `project:${string}`;
export type Attachment = {
  id: string;
  fileName: string;
  contentType: string;
  size: number;
  createdAt: string;
};
