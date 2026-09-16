import { env } from 'cloudflare:workers';
import { getDb, type Database } from '@/db';
import { getAuth } from './auth';
import { ApiError, verifyRequest } from './http';
export type Context = { db: Database; env: Cloudflare.Env };
export type TaskParams = { params: Promise<{ id: string }> };
export type ImageParams = { params: Promise<{ id: string; imageId: string }> };
export async function handle(
  request: Request,
  action: (context: Context) => Promise<Response>,
  authenticated = true,
) {
  try {
    verifyRequest(request);
    if (authenticated) {
      const session = await getAuth(env, request).api.getSession({
        headers: request.headers,
      });
      if (
        !session ||
        !session.user.emailVerified ||
        session.user.email.toLowerCase() !== env.OWNER_EMAIL.toLowerCase()
      )
        throw new ApiError(401, 'Sign in to open your planner.');
    }
    const response = await action({ db: getDb(env.DB), env });
    response.headers.set('Cache-Control', 'no-store');
    return response;
  } catch (error) {
    if (!(error instanceof ApiError))
      console.error('ToDo API error', {
        method: request.method,
        path: new URL(request.url).pathname,
        message:
          error instanceof Error
            ? error.message.split('\n')[0]
            : 'Unknown error',
      });
    return Response.json(
      {
        error:
          error instanceof ApiError
            ? error.message
            : 'Could not save your changes. Please try again.',
      },
      {
        status: error instanceof ApiError ? error.status : 500,
        headers: { 'Cache-Control': 'no-store' },
      },
    );
  }
}
