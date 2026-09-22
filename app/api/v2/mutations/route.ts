import { handle } from '../../_lib/handler';
import { readJson } from '../../_lib/http';
import { mutate } from '../../_lib/store';
import type { Operation } from '@/lib/core/types';
export const POST = (request: Request) =>
  handle(request, async ({ env }) => {
    const operation = (await readJson(request)) as unknown as Operation;
    const result = await mutate(env.DB, operation);
    return Response.json(result, { status: 'conflict' in result ? 409 : 200 });
  });
