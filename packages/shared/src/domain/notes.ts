import { z } from 'zod';

export const noteId = z.string().min(1).max(128);
export const noteFields = z.object({
  title: z.string().trim().min(1).max(120),
  body: z.string().max(20_000),
});
export const noteSchema = noteFields.extend({
  id: noteId,
  revision: z.number().int().positive(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type Note = z.infer<typeof noteSchema>;

const revision = z.number().int().positive();
export const noteCreate = noteFields
  .extend({ id: noteId, mutationId: noteId })
  .strict();
export const noteUpdate = noteFields
  .partial()
  .extend({ expectedRevision: revision, mutationId: noteId })
  .strict()
  .refine((input) => input.title !== undefined || input.body !== undefined);
export const noteDelete = z.strictObject({
  expectedRevision: revision,
  mutationId: noteId,
});
export const noteMutation = z.discriminatedUnion('method', [
  z.object({ method: z.literal('POST'), payload: noteCreate }),
  z.object({ method: z.literal('PATCH'), payload: noteUpdate }),
  z.object({ method: z.literal('DELETE'), payload: noteDelete }),
]);
export type NoteMutation = z.infer<typeof noteMutation>;
