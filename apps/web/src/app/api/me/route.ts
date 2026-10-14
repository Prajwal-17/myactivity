import { identity, route } from '../_lib/api';

export const GET = (request: Request) =>
  route(request, async () => Response.json({ user: await identity(request) }));
