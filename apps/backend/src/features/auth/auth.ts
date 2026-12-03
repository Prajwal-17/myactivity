import {
  authOrigins,
  resolveTrustedOrigins,
} from '@/src/features/auth/auth-origins';
import { devClientOrigins } from '@/src/features/auth/dev-origins';
import { mobileAuthPlugins } from '@/src/features/auth/mobile-auth-plugins';
import { isAllowedUser, ownerEmails } from '@/src/features/auth/owner';
import { getDb } from '@/db';
import { betterAuth } from 'better-auth';
import { eq } from 'drizzle-orm';
import { drizzleAdapter } from '@better-auth/drizzle-adapter';
import * as schema from '@/db/schema';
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
  const db = getDb(env.MYACTIVITY_DB);
  return betterAuth({
    appName: 'MyActivity',
    secret: env.BETTER_AUTH_SECRET,
    // This auth instance belongs to this request, including server-side getSession calls.
    baseURL,
    trustedOrigins: [
      ...trustedOrigins,
      'prajwal-myactivity://',
      'prajwal-myactivity-dev://',
      ...devClientOrigins(),
    ],
    plugins: mobileAuthPlugins(),
    database: drizzleAdapter(db, {
      provider: 'sqlite',
      schema,
      transaction: false,
    }),
    advanced: {
      ipAddress: { ipAddressHeaders: ['cf-connecting-ip'] },
      // Local Expo web and the HTTPS tunnel are different sites. Keep its
      // browser cookies usable only in the explicitly enabled dev server.
      ...(devClientOrigins().length > 0 && baseURL?.startsWith('https:')
        ? {
            defaultCookieAttributes: {
              sameSite: 'none' as const,
              secure: true,
            },
          }
        : {}),
    },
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
