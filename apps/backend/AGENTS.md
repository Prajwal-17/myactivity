# Backend Worker

Follow the root `AGENTS.md`. This app owns the Cloudflare Worker, Better Auth, D1 schema and migrations, private R2 files, and the workspace Durable Object.

- Put API handlers in `src/features/<feature>`. Reuse the feature handlers across the WebSocket protocol and any existing HTTP routes.
- Validate incoming payloads with Zod. Keep account identity and authorization in the Worker and authorize every operation against the verified account.
- Route each verified account to its own hibernating Durable Object. Use D1 for workspace records and keep existing migration history intact.
- Keep the isolated email entry in the local Wrangler config. Production builds must exclude its implementation.
- Keep backend tests in `tests`. Use local bindings and disposable state for integration tests.

Run `pnpm --filter @myactivity/backend check`, `pnpm --filter @myactivity/backend lint`, `pnpm --filter @myactivity/backend test`, and `pnpm build` from the root.
