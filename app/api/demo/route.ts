import { createDemo, route } from '../_lib/thread';
export const POST = (request: Request) => route(request, () => createDemo(request));
