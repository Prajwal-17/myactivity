# Web app

Follow the root `AGENTS.md`. This app uses Vite, React, TanStack Router, and a Hono API served by the same Cloudflare Worker, with Drizzle/D1 and R2.

- Keep the Hono API in `src/server` with backend helpers in `src/server/_lib`, client code in `src` (routes in `src/routes.tsx`), server secrets and bindings in `lib`, schema in `db`, and migrations in `drizzle`.
- Put feature compositions in `src/features` and reusable UI in `src/components`. Import cross-platform rules directly from `@myactivity/shared/domain` and transport from `@myactivity/shared/api`.
- Keep server secrets and bindings out of client code. Preserve verified-owner checks, per-resource authorization, mutation origin checks, and private attachment access.
- Preserve the PWA assets and existing web behavior when changing shared code. Use the shared CSS palette rather than copying token definitions.

From the repository root:

```sh
pnpm --filter @myactivity/web dev:local
pnpm --filter @myactivity/web check
pnpm --filter @myactivity/web lint
pnpm --filter @myactivity/web test:unit
pnpm --filter @myactivity/web build
```

`pnpm --filter @myactivity/web test` also runs the isolated browser suite, which requires Chromium. Test data stays local; do not commit screenshots or runner output. Deployment commands live in this app and must use `apps/web/wrangler.jsonc` or the generated `dist/server/wrangler.json` as appropriate.
