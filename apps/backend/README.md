# MyActivity backend

The Hono Worker serves Better Auth, the workspace WebSocket, private file
transfers, and the built web app. Account Durable Objects coordinate workspace
commands. D1 stores records and R2 stores attachments.

## Local development

Run `pnpm dev:local` from the root for isolated email sign-in. It applies
migrations automatically and keeps its state separate from regular development.

For Google sign-in, copy `.env.example` to `.dev.vars` in this directory. Set
the Better Auth secret, Google client credentials, `OWNER_EMAILS`, and
`BETTER_AUTH_URL`. Use the origin you open in the browser and register its
`/api/auth/callback/google` URL with Google. The default web origins are
`http://localhost:5173` for `pnpm dev` and `http://localhost:4173` for
`pnpm start`.

```sh
pnpm --filter @myactivity/backend db:local
pnpm dev
pnpm --filter @myactivity/backend test
```

For the configured development tunnel, forward
`myactivity-dev-tunnel.prajwal.sh` to Vite on port 5173. Set
`MYACTIVITY_DEV_HOST=myactivity-dev-tunnel.prajwal.sh` when running `pnpm dev`
and use the HTTPS tunnel origin for OAuth.

## Cloudflare

Run `pnpm build` from the root to build the SPA and dry-run the Worker bundle.
The production `wrangler.jsonc` serves `../web/dist` alongside the API on the
same origin. For a new Cloudflare account, configure the domain, bindings,
auth origins, owner allowlist, and secrets for that account. Apply the D1
migrations in `drizzle/` before serving traffic.

For Workers Builds, use the repository root, `pnpm build` as the build command,
and `pnpm --filter @myactivity/backend exec wrangler deploy` as the deploy command.
