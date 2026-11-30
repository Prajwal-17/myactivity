# MyActivity backend

Hono serves Better Auth, private file transfers, and the workspace WebSocket. Each account connects to its own Cloudflare Durable Object, which coordinates workspace commands and tells connected clients when data changes. D1 holds the existing workspace and authentication records. R2 holds attachments.

## Local development

Run `pnpm dev:local` from the repository root for isolated email sign-in with disposable local resources. To test Google sign-in, copy `.env.example` in this directory to `.dev.vars` and fill in the Google credentials, Better Auth secret, configured origins, and verified-owner allowlist. Register the origin's `/api/auth/callback/google` URL with Google.

```sh
pnpm --filter @myactivity/backend db:local
pnpm dev
pnpm --filter @myactivity/backend test
```

For the configured development tunnel, forward `myactivity-dev-tunnel.prajwal.sh` to Vite on port 5173 and start with `MYACTIVITY_DEV_HOST=myactivity-dev-tunnel.prajwal.sh pnpm dev`. Vite proxies API requests and WebSocket upgrades to the loopback Worker.

Regular `pnpm dev` uses `http://localhost:5173` for authentication; `pnpm start`
uses `http://localhost:4173`. Register the corresponding
`/api/auth/callback/google` URLs with Google. `MYACTIVITY_WEB_PORT` changes the
local web port for either command. The deployed Worker uses its configured
HTTPS origin independently of these local settings.

## Cloudflare setup

From the repository root, run `pnpm build` to build the SPA and check Worker packaging with Wrangler's dry run. The Worker config in this directory serves `../web/dist` as static assets, so the SPA, cookies, and WebSocket share an origin.

The `myactivity` Worker serves the web build and API on the same domain. Production uses `myactivity-db` for workspace data and `myactivity-attachments` for private task files. For a new account, configure the Worker name, domain, database ID and name, and bucket name in `wrangler.jsonc`. Configure the auth origins and owner emails there, add the required Better Auth and Google secrets in Cloudflare, and register the matching OAuth redirect URL. The Worker config includes the SQLite Durable Object migration.

For Workers Builds, select the repository root and use `pnpm build` as the build command. When you're ready to publish, use `pnpm --filter @myactivity/backend exec wrangler deploy` as the deploy command. Apply the migrations in `drizzle/` before serving traffic from a fresh D1 database.
