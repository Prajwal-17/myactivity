import { z } from 'zod';
export const colors = ['violet', 'blue', 'green', 'orange', 'rose'] as const;
export const projectSchema = z.object({
  id: z.string().min(1).max(100),
  name: z.string().trim().min(1).max(60),
  color: z.enum(colors),
  archived: z.boolean().optional(),
});
export const subtaskSchema = z.object({
  id: z.string().min(1).max(100),
  title: z.string().trim().min(1).max(300),
  done: z.boolean(),
  notes: z.string().max(10000).optional(),
  date: z.iso.date().nullable().optional(),
  time: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .nullable()
    .optional(),
  createdAt: z.number().optional(),
  completedAt: z.number().nullable().optional(),
});
export const taskSchema = z.object({
  id: z.string().min(1).max(100),
  title: z.string().trim().min(1).max(300),
  notes: z.string().max(10000),
  projectId: z.string().nullable(),
  done: z.boolean(),
  date: z.iso.date().nullable().optional(),
  time: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .nullable()
    .optional(),
  createdAt: z.number(),
  completedAt: z.number().nullable(),
  subtasks: z.array(subtaskSchema).max(100),
});
export const workspaceSchema = z
  .object({
    projects: z.array(projectSchema).max(100),
    tasks: z.array(taskSchema).max(10000),
  })
  .superRefine((state, ctx) => {
    for (const task of state.tasks) {
      if (new Set(task.subtasks.map((s) => s.id)).size !== task.subtasks.length)
        ctx.addIssue({
          code: 'custom',
          message: 'Duplicate subtask identifiers.',
        });
      if (task.subtasks.some((subtask) => subtask.time && !subtask.date))
        ctx.addIssue({
          code: 'custom',
          message: 'A subtask time requires a date.',
        });
      if (task.time && !task.date)
        ctx.addIssue({
          code: 'custom',
          message: 'A task time requires a date.',
        });
    }
    const projects = new Set(state.projects.map((p) => p.id));
    if (
      projects.size !== state.projects.length ||
      new Set(state.tasks.map((t) => t.id)).size !== state.tasks.length
    )
      ctx.addIssue({ code: 'custom', message: 'Duplicate identifiers.' });
    if (
      state.tasks.some(
        (t) => t.projectId !== null && !projects.has(t.projectId),
      )
    )
      ctx.addIssue({ code: 'custom', message: 'Unknown project.' });
  });
export type Project = z.infer<typeof projectSchema>;
export type Task = z.infer<typeof taskSchema>;
export type Workspace = z.infer<typeof workspaceSchema>;
export type User = { id: string; email: string };
export type View = 'inbox' | 'today' | 'upcoming' | `project:${string}`;
