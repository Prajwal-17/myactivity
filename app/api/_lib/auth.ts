import { authOrigins } from '@/lib/auth-origins';
import { betterAuth } from 'better-auth';
import { ApiError } from './http';
import { eq } from 'drizzle-orm';
import { drizzleAdapter } from '@better-auth/drizzle-adapter';
import { drizzle } from 'drizzle-orm/d1';
import * as schema from '@/db/schema';
export type Bindings = Cloudflare.Env;
export { authOrigins } from '@/lib/auth-origins';
export function getAuth(env: Bindings, request: Request) {
  if (!env.BETTER_AUTH_SECRET || !env.BETTER_AUTH_URL || !env.OWNER_EMAIL)
    throw new Error('Authentication environment is missing.');
  const origins = authOrigins(env.BETTER_AUTH_URL);
  const origin = new URL(request.url).origin;
  if (!origins.includes(origin))
    throw new ApiError(
      403,
      'This app address is not configured. Add its origin to BETTER_AUTH_URL.',
    );
  return betterAuth({
    appName: 'ToDo',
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
            const user = await drizzle(env.DB)
              .select({
                email: schema.user.email,
                emailVerified: schema.user.emailVerified,
              })
              .from(schema.user)
              .where(eq(schema.user.id, session.userId))
              .get();
            if (
              !user ||
              !user.emailVerified ||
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
    session: { expiresIn: 60 * 60 * 24 * 20, updateAge: 60 * 60 * 24 },
  });
}
