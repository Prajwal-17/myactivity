import { env } from 'cloudflare:workers';
import { startMobileSignIn } from '@/lib/mobile-auth';
import { getAuth } from '../../_lib/auth';
import { route } from '../../_lib/api';
import { ApiError } from '../../_lib/http';

export const GET = (request: Request) =>
  route(request, async () => {
    if (typeof __LOCAL_DEV__ !== 'undefined' && __LOCAL_DEV__)
      throw new ApiError(404, 'Not found.');
    if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET)
      throw new ApiError(503, 'Google sign-in is not configured yet.');
    return startMobileSignIn(getAuth(env, request), request);
  });
