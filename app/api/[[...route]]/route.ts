import { env } from 'cloudflare:workers';
import { api } from '@/server/api';
const handle = (request: Request) => api.fetch(request, { DB: env.DB });
export const GET = handle;
export const POST = handle;
export const PATCH = handle;
export const DELETE = handle;
