# MyActivity web

Vinext and React on Cloudflare Workers, using Better Auth, D1, and R2.

From the repository root:

```sh
pnpm dev:local
```

Open `http://localhost:3000` and enter any development email. The same email restores its isolated workspace. This entry also works for **MyActivity Dev** through `https://todo-dev-tunnel.prajwal.sh` when it forwards to this server. The isolated backend uses separate local D1/R2 data; production builds exclude email entry.

For Google authentication, copy `.env.example` to `.dev.vars` in this directory and set `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `OWNER_EMAILS`, `GOOGLE_CLIENT_ID`, and `GOOGLE_CLIENT_SECRET`. Register the backend's `/api/auth/callback/google` URL with Google, then run:

```sh
pnpm --filter @myactivity/web db:local
pnpm dev
```

The existing development tunnel is `https://todo-dev-tunnel.prajwal.sh`, forwarding to port 3000.

```sh
pnpm --filter @myactivity/web test:unit
pnpm --filter @myactivity/web exec playwright install chromium
pnpm --filter @myactivity/web test
pnpm build
pnpm --filter @myactivity/web start
```

For deployment, configure bindings in `wrangler.jsonc` and secrets through Wrangler. Run `pnpm --filter @myactivity/web exec wrangler d1 migrations apply DB --remote`, `pnpm build`, then `pnpm --filter @myactivity/web deploy`.

Cloudflare Workers Builds uses the repository root with `pnpm build` and `pnpm --filter @myactivity/web deploy`. Build output is `apps/web/dist`; local data is `apps/web/.wrangler/local-dev/`.
