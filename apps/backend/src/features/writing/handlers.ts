import { ApiError } from '@/src/http';
import { createWriting, listWriting } from './repository';
import { deleteWriting, findWriting, updateWriting } from './repository';
import { getDb } from '@/db';
import { writingCreateSchema } from '@myactivity/shared/domain';
import { writingPatchSchema } from '@myactivity/shared/domain';
import type { FeatureHandler } from '@/src/feature-handler';

export const writingList: FeatureHandler = async ({ env, user }) => {
  return Response.json({
    writing: await listWriting(getDb(env.DB), user.id),
  });
};
export const writingCreate: FeatureHandler = async ({ env, user, body }) => {
  const parsed = writingCreateSchema.safeParse(body);
  if (!parsed.success)
    throw new ApiError(400, 'Write between 1 and 10,000 characters.');
  return Response.json(
    { writing: await createWriting(getDb(env.DB), user.id, parsed.data) },
    { status: 201 },
  );
};

export const writingGet: FeatureHandler = async ({
  env,
  user,
  params: { id },
}) => {
  const writing = await findWriting(getDb(env.DB), user.id, id);
  if (!writing) throw new ApiError(404, 'Writing entry not found.');
  return Response.json({ writing });
};
export const writingUpdate: FeatureHandler = async ({
  env,
  user,
  params: { id },
  body,
}) => {
  const parsed = writingPatchSchema.safeParse(body);
  if (!parsed.success)
    throw new ApiError(400, 'Write between 1 and 10,000 characters.');
  return Response.json({
    writing: await updateWriting(
      getDb(env.DB),
      user.id,
      id,
      parsed.data.content,
      parsed.data.date,
      parsed.data.time,
    ),
  });
};
export const writingDelete: FeatureHandler = async ({
  env,
  user,
  params: { id },
}) => {
  await deleteWriting(getDb(env.DB), user.id, id);
  return Response.json({ ok: true });
};
