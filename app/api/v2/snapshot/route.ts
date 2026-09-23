import { handle } from '../../_lib/handler';
import { readSnapshot } from '../../_lib/store';

export const GET = (request: Request) =>
  handle(request, async ({ env }) => Response.json(await readSnapshot(env.DB)));
