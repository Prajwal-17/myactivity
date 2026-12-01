# MyActivity web

React 19 and React Router run as a Vite 8 single-page application. The browser opens its IndexedDB workspace immediately, queues explicit saves locally, and exchanges workspace data through an authenticated WebSocket while visible and connected.

```sh
pnpm dev:local
pnpm --filter @myactivity/web test:unit
pnpm --filter @myactivity/web exec playwright install chromium
pnpm --filter @myactivity/web test
pnpm build
pnpm --filter @myactivity/backend start
```

Open `http://localhost:5173` for local development. The production SPA is served by Cloudflare Pages. See the [backend setup](../backend/README.md) for Google sign-in, Cloudflare bindings, and the development tunnel.

To preview the built apps as separate local processes, run `pnpm build` and then
`pnpm start` from the repository root. Open `http://localhost:4173`; the web
preview forwards API and WebSocket requests to the Worker on port 8787. Set
`MYACTIVITY_WORKER_PORT` or `MYACTIVITY_WORKER_ORIGIN` to select a different
Worker endpoint, and `MYACTIVITY_WEB_PORT` to change the web port. The preview
also accepts `MYACTIVITY_PREVIEW_WORKER_ORIGIN` as a proxy override.
Google sign-in requires credentials and an authorized callback for the origin.
Deployed builds use same-origin API URLs and do not use the preview proxy.

## Cloudflare Pages

Build with `pnpm --filter @myactivity/web build` and deploy from the repository
root with `pnpm --filter @myactivity/backend exec wrangler pages deploy --cwd ../web --branch master`.
The `myactivity-web` project serves the Vite output. Its Pages Function forwards
`/api`, `/api/*`, and `/health` to the `myactivity` Worker using a service binding.
