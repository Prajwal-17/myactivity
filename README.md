# ToDo

A personal task planner for web, iOS, and Android. Projects, Someday, weekly planning and review, list/board views, subtasks, scheduling, Markdown notes, private attachments, and themes share the same authenticated Cloudflare backend.

## Workspace

```text
apps/web                 Vinext, React, Cloudflare Workers / D1 / R2
apps/mobile              Expo Router, React Native, Uniwind, React Native Reusables
  src/app                Thin routes and native navigation
  src/features           Auth, tasks, projects, week, attachments, profile
  src/components/ui      Owned native primitives
  src/providers          Session, account query/sync lifecycle, appearance
  src/lib                Platform configuration and utilities
packages/domain          Zod schemas, contracts, dates, task trees and sync rules
packages/api-client      Authenticated transport, account query definitions, sparse writes
packages/design-tokens   Authored web tokens and native sRGB equivalents
packages/typescript-config
```

Use Node 24 and pnpm 12.4.1 (the root `packageManager` is pinned). There is one workspace lockfile. Install from the repository root:

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm dev:local
```

Open `http://127.0.0.1:3000` and enter a development email. The same email reopens its isolated workspace without Google credentials. Local sign-in remains loopback-only and is excluded from production builds. Local D1/R2 data now lives in `apps/web/.wrangler/local-dev/`; existing data should be moved there when migrating a checkout. Production bindings and migrations are unchanged.

## Web authentication and deployment

Copy `apps/web/.env.example` to `apps/web/.dev.vars` for authenticated development. Fill in `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `OWNER_EMAILS`, `GOOGLE_CLIENT_ID`, and `GOOGLE_CLIENT_SECRET`. Register `http://localhost:3000/api/auth/callback/google` in Google OAuth.

```sh
pnpm db:local
pnpm dev
pnpm build:web
pnpm start
```

The web app still builds to `apps/web/dist`. Its Wrangler config, D1 migrations, R2 binding, PWA, and browser suite moved together. Set production bindings and origins in `apps/web/wrangler.jsonc`, and set secrets using `pnpm --filter @todo/web exec wrangler secret put <NAME>`. `OWNER_EMAILS` still requires verified, allowlisted Google accounts for every platform.

```sh
pnpm --filter @todo/web exec wrangler d1 migrations apply DB --remote
pnpm build:web
pnpm deploy:web
```

For Cloudflare Workers Builds, use repository root as the working directory, `pnpm build:web` as the build command, and `pnpm deploy:web` as the deploy command (or set the dashboard root to `apps/web` and retain the app-local commands). Update any dashboard path that previously pointed to the root Wrangler config. This PR does not deploy or modify production data.

## Native app

See [MOBILE.md](MOBILE.md) for setup, release builds, compatibility decisions, behavior, and the device acceptance matrix.

```sh
cp apps/mobile/.env.example apps/mobile/.env
# Point EXPO_PUBLIC_API_URL at the same authenticated backend as the web app.
pnpm dev:mobile
pnpm ios      # macOS + Xcode
pnpm android  # Android SDK + emulator/device
```

The native app uses Google sign-in through Better Auth's Expo integration and SecureStore. Deploy the updated web backend before testing native OAuth. Its `prajwal-todo://auth-callback` is a native callback; Google still redirects to the backend's existing HTTPS `/api/auth/callback/google` endpoint. The isolated email-only local development sign-in is intentionally unavailable to native devices.

## Commands and checks

| Command | Purpose |
| --- | --- |
| `pnpm dev` / `pnpm dev:local` | Web Google auth / isolated local auth |
| `pnpm dev:mobile` | Expo development client |
| `pnpm build` / `pnpm build:web` | Production web build through Turbo |
| `pnpm check` | Shared, web, and mobile TypeScript |
| `pnpm lint` | Shared, web, and mobile lint |
| `pnpm test:unit` | Web/shared rules, transport, and native workflow tests |
| `pnpm test` | All tests, including isolated web browser scenarios |
| `pnpm mobile:export` | Bundle iOS and Android with Metro/Hermes |
| `pnpm mobile:doctor` | Expo project and dependency validation |

Install Chromium with `pnpm --filter @todo/web exec playwright install chromium`, or set `BROWSER_EXECUTABLE_PATH=/path/to/chromium`. The browser suite owns its production build, local servers, disposable D1/R2 state, and cleanup. It needs no Google credentials. CI checks all workspaces, browser behavior, Expo version alignment, and both native bundles. Native device validation and signed EAS builds are separate release steps.
