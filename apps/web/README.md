# MyActivity web

Run `pnpm dev` from the repository root and open `http://localhost:5173`.
The Vite dev server proxies API requests and WebSockets to the local Worker.
The component gallery is available at `/dev/components` in development.

## Checks

```sh
pnpm --filter @myactivity/web check
pnpm --filter @myactivity/web lint
pnpm --filter @myactivity/web test:unit
pnpm --filter @myactivity/web exec playwright install chromium
pnpm --filter @myactivity/web test
```

## Built development preview

Run `pnpm build` and then `pnpm start` from the root. Open
`http://localhost:4173`; the web preview forwards API and WebSocket requests to
the Worker on port 8787. Set `MYACTIVITY_WORKER_PORT` or
`MYACTIVITY_WORKER_ORIGIN` to select a different backend, and
`MYACTIVITY_WEB_PORT` to change the web port. The preview also accepts
`MYACTIVITY_PREVIEW_WORKER_ORIGIN` as a proxy override. The built development
app uses the same local database and email sign-in as `pnpm dev`. A forwarding
server on port 5173 keeps the mobile tunnel URL the same.

## Cloudflare Pages

Build production artifacts with `pnpm build:production` and deploy from the root with
`pnpm --filter @myactivity/backend exec wrangler pages deploy --cwd ../web --branch master`.
The `myactivity-web` project serves the Vite output. Its Pages Function forwards
`/api`, `/api/*`, and `/health` to the `myactivity` Worker using a service binding.
Deployed builds use same-origin API URLs.
