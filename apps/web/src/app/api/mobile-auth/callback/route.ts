import { env } from 'cloudflare:workers';
import { finishMobileSignIn } from '@/lib/mobile-auth';
import { getAuth } from '../../_lib/auth';
import { route } from '../../_lib/api';
import { ApiError } from '../../_lib/http';

export const GET = (request: Request) =>
  route(request, async () => {
    if (typeof __LOCAL_DEV__ !== 'undefined' && __LOCAL_DEV__)
      throw new ApiError(404, 'Not found.');
    return finishMobileSignIn(
      getAuth(env, request),
      request,
      env.OWNER_EMAILS ?? '',
    );
  });
