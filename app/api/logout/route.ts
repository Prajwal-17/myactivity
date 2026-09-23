import { endDemo, route } from '../_lib/thread';
export const POST = (request: Request) => route(request, () => endDemo(request));
