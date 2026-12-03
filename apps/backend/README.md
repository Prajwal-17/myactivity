# MyActivity backend

The Hono Worker serves Better Auth, the workspace WebSocket, and private file
transfers. Cloudflare Pages serves the web app. Account Durable Objects
coordinate workspace commands. D1 stores records and R2 stores attachments.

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
The `myactivity` Worker serves the API through the Pages service binding.
Production uses `myactivity-db` for workspace data and `myactivity-attachments`
for private task files. Configure the database ID, bucket name, auth origin,
and owner allowlist in `wrangler.jsonc`. Set Better Auth and Google secrets on
this Worker and register the Pages custom domain's OAuth callback with Google.

Apply D1 migrations before deploying the backend, then deploy the Pages frontend:

```sh
pnpm --filter @myactivity/backend exec wrangler d1 migrations apply MYACTIVITY_DB --remote
pnpm --filter @myactivity/backend exec wrangler deploy
pnpm --filter @myactivity/backend exec wrangler pages deploy --cwd ../web --branch master
```
