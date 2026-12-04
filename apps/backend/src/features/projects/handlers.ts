import {
  deleteProject,
  findProject,
  updateProject,
} from '@/src/data/resources';
import { ApiError } from '@/src/http';
import { createProject, listProjects } from '@/src/data/resources';
import { getDb } from '@/db';
import { projectWriteSchema } from '@myactivity/shared/domain';
import type { FeatureHandler } from '@/src/feature-handler';

export const projectList: FeatureHandler = async ({ env, user }) => {
  const db = getDb(env.MYACTIVITY_DB);
  return Response.json({ projects: await listProjects(db, user.id) });
};

export const projectCreate: FeatureHandler = async ({ env, user, body }) => {
  const db = getDb(env.MYACTIVITY_DB);
  const parsed = projectWriteSchema.safeParse(body);
  if (!parsed.success) throw new ApiError(400, 'Invalid project.');
  return Response.json(
    { project: await createProject(db, user.id, parsed.data) },
    { status: 201 },
  );
};

const projectPatchSchema = projectWriteSchema
  .omit({ id: true })
  .partial()
  .strict();

export const projectGet: FeatureHandler = async ({
  env,
  user,
  params: { id },
}) => {
  const db = getDb(env.MYACTIVITY_DB);
  const project = await findProject(db, user.id, id);
  if (!project) throw new ApiError(404, 'Project not found.');
  return Response.json({ project });
};

export const projectUpdate: FeatureHandler = async ({
  env,
  user,
  params: { id },
  body,
}) => {
  const db = getDb(env.MYACTIVITY_DB);
  const current = await findProject(db, user.id, id);
  if (!current) throw new ApiError(404, 'Project not found.');
  const parsed = projectPatchSchema.safeParse(body);
  if (!parsed.success || Object.keys(parsed.data ?? {}).length === 0)
    throw new ApiError(400, 'Invalid project update.');
  const merged = projectWriteSchema.safeParse({
    id,
    name: current.name,
    description: current.description,
    color: current.color,
    archived: current.archived,
    position: current.position,
    headings: current.headings,
    ...parsed.data,
  });
  if (!merged.success) throw new ApiError(400, 'Invalid project update.');
  const project = merged.data;
  const saved = await updateProject(
    db,
    user.id,
    id,
    {
      name: project.name,
      description: project.description,
      color: project.color,
      archived: project.archived,
      position: project.position ?? current.position,
      headings: project.headings,
    },
    Object.keys(parsed.data),
  );
  if (!saved) throw new ApiError(500, 'Project could not be saved.');
  return Response.json({
    project: saved,
  });
};

export const projectDelete: FeatureHandler = async ({
  env,
  user,
  params: { id },
}) => {
  const db = getDb(env.MYACTIVITY_DB);
  if (!(await deleteProject(db, user.id, id)))
    throw new ApiError(404, 'Project not found.');
  return Response.json({ ok: true });
};
