import { env } from 'cloudflare:workers';
import { z } from 'zod';
import { identity, route } from '@/src/app/api/_lib/api';
import { ApiError, readJson } from '@/src/app/api/_lib/http';
import { duplicateTask } from '@/src/app/api/_lib/resources';
import type { TaskParams } from '@/src/app/api/_lib/route-types';

const schema = z
  .object({
    projectId: z
      .string()
      .regex(/^[a-zA-Z0-9_.~-]{1,100}$/)
      .nullable(),
  })
  .strict();
export const POST = (request: Request, { params }: TaskParams) =>
  route(request, async () => {
    const user = await identity(request);
    const { id } = await params;
    const parsed = schema.safeParse(await readJson(request));
    if (!parsed.success)
      throw new ApiError(400, 'Invalid destination project.');
    return Response.json(
      {
        tasks: await duplicateTask(env.DB, user.id, id, parsed.data.projectId),
      },
      { status: 201 },
    );
  });
