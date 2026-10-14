import { authOrigins, resolveTrustedOrigins } from '@/lib/auth-origins';
import { isAllowedUser, ownerEmails } from '@/lib/owner';
import { getDb } from '@/db';
import { betterAuth } from 'better-auth';
import { eq } from 'drizzle-orm';
import { drizzleAdapter } from '@better-auth/drizzle-adapter';
import * as schema from '@/db/schema';
import { expo } from '@better-auth/expo';
export type Bindings = Cloudflare.Env;
export function getAuth(env: Bindings, request: Request) {
  if (
    !env.BETTER_AUTH_SECRET ||
    !env.BETTER_AUTH_URL ||
    ownerEmails(env.OWNER_EMAILS).size === 0
  )
    throw new Error('Authentication environment is missing.');
  const origins = authOrigins(env.BETTER_AUTH_URL);
  // Serve from whatever hostname reached this Worker (production, preview,
  // tunnel, or local port) instead of 403ing unknown addresses. The hostname
  // is selected by edge routing, while per-mutation Origin checks stay in
  // verifyRequest and Better Auth.
  const origin = new URL(request.url).origin;
  const trustedOrigins = resolveTrustedOrigins(origins, origin);
  const baseURL = trustedOrigins.includes(origin) ? origin : origins[0];
  const db = getDb(env.DB);
  return betterAuth({
    appName: 'ToDo',
    secret: env.BETTER_AUTH_SECRET,
    // This auth instance belongs to this request, including server-side getSession calls.
    baseURL,
    trustedOrigins: [...trustedOrigins, 'prajwal-todo://'],
    plugins: [expo()],
    database: drizzleAdapter(db, {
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
            if (!isAllowedUser(user, env.OWNER_EMAILS)) return false;
            return { data: user };
          },
        },
      },
      session: {
        create: {
          before: async (session) => {
            const user = await db
              .select({
                email: schema.user.email,
                emailVerified: schema.user.emailVerified,
              })
              .from(schema.user)
              .where(eq(schema.user.id, session.userId))
              .get();
            if (!isAllowedUser(user, env.OWNER_EMAILS)) return false;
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
