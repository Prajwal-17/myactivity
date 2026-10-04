import { z } from 'zod';

export const colors = ['violet', 'blue', 'green', 'orange', 'rose'] as const;
const idSchema = z.string().regex(/^[a-zA-Z0-9_.~-]{1,100}$/);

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
    time: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
      .nullable(),
    completedAt: z.iso.datetime().nullable(),
    aiAgent: z.boolean().optional(),
    cancelledAt: z.iso.datetime().nullable().optional(),
    cancellationReason: z.string().trim().max(1000).optional(),
    goalWeek: z.iso.date().nullable().optional(),
    position: z.number(),
  })
  .strict();

export const taskWriteSchema = taskFieldsSchema.superRefine((task, ctx) => {
  if (task.completedAt && task.cancelledAt) {
    ctx.addIssue({
      code: 'custom',
      message: 'A task cannot be completed and canceled.',
      path: ['cancelledAt'],
    });
  }
  if (
    task.goalWeek &&
    new Date(task.goalWeek + 'T12:00:00Z').getUTCDay() !== 1
  ) {
    ctx.addIssue({
      code: 'custom',
      message: 'Choose a Monday for the goal week.',
      path: ['goalWeek'],
    });
  }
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
  aiAgent?: boolean;
  cancelledAt?: string | null;
  cancellationReason?: string;
  goalWeek?: string | null;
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
export type User = { id: string; email: string };
export type View = 'inbox' | 'today' | 'upcoming' | `project:${string}`;
export type Attachment = {
  id: string;
  fileName: string;
  contentType: string;
  size: number;
  createdAt: string;
};

export const weeklyGoalWriteSchema = z
  .object({
    weekStart: z.iso
      .date()
      .refine(
        (date) => new Date(date + 'T12:00:00Z').getUTCDay() === 1,
        'The week must start on Monday.',
      ),
    title: z.string().trim().max(300),
  })
  .strict();
export type WeeklyGoal = {
  weekStart: string;
  title: string;
  updatedAt: string;
};
