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

Open `http://localhost:5173` for local development. The built SPA is served by the Worker. See the [backend setup](../backend/README.md) for Google sign-in, Cloudflare bindings, and the development tunnel.
