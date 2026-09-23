import { identity, route } from '../_lib/thread';
export const GET = (request: Request) => route(request, async () => Response.json({ user: await identity(request) }));
