import { betterAuth } from 'better-auth';
import { HTTPException } from 'hono/http-exception';
import { drizzleAdapter } from '@better-auth/drizzle-adapter';
import { drizzle } from 'drizzle-orm/d1';
import * as schema from '../db/schema';
export type Bindings = {
  DB: D1Database;
  BETTER_AUTH_SECRET: string;
  BETTER_AUTH_URL: string;
  OWNER_EMAIL: string;
  GOOGLE_CLIENT_ID: string;
  GOOGLE_CLIENT_SECRET: string;
  IMAGES: R2Bucket;
};
/** Keep origins explicit: never derive trusted domains from client-supplied headers. */
export function authOrigins(value: string): string[] {
  const entries = value.split(/[,\s]+/).filter(Boolean);
  if (!entries.length)
    throw new Error('BETTER_AUTH_URL must contain at least one app origin.');
  return [
    ...new Set(
      entries.map((entry) => {
        let url: URL;
        try {
          url = new URL(entry);
        } catch {
          throw new Error(
            'BETTER_AUTH_URL must contain full URLs separated by commas.',
          );
        }
        const local = ['localhost', '127.0.0.1', '[::1]'].includes(
          url.hostname,
        );
        if (
          (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) ||
          url.username ||
          url.password ||
          url.pathname !== '/' ||
          url.search ||
          url.hash ||
          url.host.includes('*')
        )
          throw new Error(
            'BETTER_AUTH_URL entries must be HTTPS origins without paths, credentials, or wildcards. HTTP is allowed for localhost.',
          );
        return url.origin;
      }),
    ),
  ];
}
export function getAuth(env: Bindings, request: Request) {
  if (!env.BETTER_AUTH_SECRET || !env.BETTER_AUTH_URL || !env.OWNER_EMAIL)
    throw new Error('Authentication environment is missing.');
  const origins = authOrigins(env.BETTER_AUTH_URL);
  const origin = new URL(request.url).origin;
  if (!origins.includes(origin))
    throw new HTTPException(403, {
      message:
        'This app address is not configured. Add its origin to BETTER_AUTH_URL.',
    });
  return betterAuth({
    appName: 'Arc',
    secret: env.BETTER_AUTH_SECRET,
    // This auth instance belongs to this request, including server-side getSession calls.
    baseURL: origin,
    trustedOrigins: origins,
    database: drizzleAdapter(drizzle(env.DB, { schema }), {
      provider: 'sqlite',
      schema,
      transaction: false,
    }),
    advanced: { ipAddress: { ipAddressHeaders: ['cf-connecting-ip'] } },
    emailAndPassword: { enabled: false },
    socialProviders: {
      google: {
        clientId: env.GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET,
        prompt: 'select_account',
      },
    },
    account: {
      accountLinking: { enabled: true, trustedProviders: ['google'] },
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            if (
              !user.emailVerified ||
              user.email.toLowerCase() !== env.OWNER_EMAIL.toLowerCase()
            )
              return false;
            return { data: user };
          },
        },
      },
      session: {
        create: {
          before: async (session) => {
            const user = await env.DB.prepare(
              'SELECT email, email_verified FROM user WHERE id=?',
            )
              .bind(session.userId)
              .first<{ email: string; email_verified: number }>();
            if (
              !user ||
              !user.email_verified ||
              user.email.toLowerCase() !== env.OWNER_EMAIL.toLowerCase()
            )
              return false;
            return { data: session };
          },
        },
      },
    },
    rateLimit: {
      enabled: true,
      storage: 'database',
      modelName: 'rateLimit',
      window: 60,
      max: 60,
      customRules: { '/sign-in/social': { window: 60, max: 8 } },
    },
    session: { expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
  });
}
