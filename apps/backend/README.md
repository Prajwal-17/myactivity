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

The `myactivity` Worker serves the API through the Pages service binding.
Production uses `myactivity-db` for workspace data and `myactivity-attachments`
for private task files. Configure the database ID, bucket name, auth origin, and
owner allowlist in `wrangler.jsonc`. Set Better Auth and Google secrets on the
Worker and register the Pages custom domain's OAuth callback with Google.

From the repository root, run `pnpm --filter @myactivity/backend build` to check
Worker packaging. Deploy with `pnpm --filter @myactivity/backend exec wrangler deploy`.
Apply the migrations in `drizzle/` before serving traffic from a fresh D1 database.
