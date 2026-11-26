# MyActivity web

Vite SPA (React + TanStack Router) with a Hono API in the same Cloudflare Worker, using Better Auth, D1, and R2.

From the repository root:

```sh
pnpm dev:local
```

Open `http://localhost:3000` and enter any development email. The same email restores its isolated workspace. This entry also works for **MyActivity Dev** through `https://myactivity-dev-tunnel.prajwal.sh` when it forwards to this server. The isolated backend uses separate local D1/R2 data; production builds exclude email entry.

For Google authentication, copy `.env.example` to `.dev.vars` in this directory and set `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `OWNER_EMAILS`, `GOOGLE_CLIENT_ID`, and `GOOGLE_CLIENT_SECRET`. Register the backend's `/api/auth/callback/google` URL with Google, then run:

```sh
pnpm --filter @myactivity/web db:local
pnpm dev
```

Configure the development tunnel hostname as `https://myactivity-dev-tunnel.prajwal.sh`, forwarding to port 3000.

```sh
pnpm --filter @myactivity/web test:unit
pnpm --filter @myactivity/web exec playwright install chromium
pnpm --filter @myactivity/web test
pnpm build
pnpm --filter @myactivity/web start
```

For deployment, configure bindings in `wrangler.jsonc` and secrets through Wrangler. Run `pnpm --filter @myactivity/web exec wrangler d1 migrations apply DB --remote`, `pnpm build`, then `pnpm --filter @myactivity/web run deploy`.

Cloudflare Workers Builds uses root directory `/`, build command `pnpm build`, and deploy command `pnpm --filter @myactivity/web run deploy`. The deploy script uses the workspace's pinned Wrangler version and generated `dist/server/wrangler.json` configuration. Build output is `apps/web/dist`; local data is `apps/web/.wrangler/local-dev/`.

The original production Worker was renamed in place to `myactivity`, with canonical domain `myactivity.prajwal.sh`. Deploy to this Worker rather than creating another one. Route `myactivity-dev-tunnel.prajwal.sh` to local port 3000, and update `BETTER_AUTH_URL` and Google’s web authorized origins/redirects. The existing D1 database ID/name and R2 bucket name stay attached to preserve data. Update Workers Builds’ GitHub repository connection to `Prajwal-17/myactivity` when renaming its build project.

Workspace data and pending task/project/note writes live per account in IndexedDB. Cached account metadata opens the workspace before background session verification; cookies remain the only browser credential. Sync runs after local saves, on focus/reconnect, and once per minute while visible and connected. Web Locks prevent competing tab writers. API requests include the expected account ID to stop queued edits following a different cookie session. Network failures keep edits queued; validation/permission failures roll back with retry. Same-field edits use the last server write. Attachments remain online operations. The PWA caches visited shells/assets for fast reopening and never reloads an open editor to install an update.
