# MyActivity backend

The Hono Worker serves Better Auth, the workspace WebSocket, and private file
transfers. Cloudflare Pages serves the web app. Account Durable Objects
coordinate workspace commands. D1 stores records and R2 stores attachments.

## Local development

Run `pnpm dev` from the root for email sign-in. It applies migrations
automatically. `pnpm build` followed by `pnpm start` uses the same local
database, attachments, and email sign-in. Vite uses `http://localhost:5173`
for development and `http://localhost:4173` for the built preview.

```sh
pnpm dev
pnpm --filter @myactivity/backend test
```

For Expo Go, forward `myactivity-dev-tunnel.prajwal.sh` to the web server on
port 5173. Both workflows forward API and WebSocket traffic to the Worker.

## Cloudflare

Run `pnpm build:production` from the root to build the SPA and dry-run the Worker bundle.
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
