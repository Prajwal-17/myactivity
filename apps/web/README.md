# MyActivity web

Run `pnpm dev:local` from the repository root and open `http://localhost:5173`.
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

## Production preview

Run `pnpm build` and then `pnpm start` from the root. Open
`http://localhost:4173` for the Vite preview, which proxies to the local Worker.
Set `MYACTIVITY_WEB_PORT` to change the web port or
`MYACTIVITY_PREVIEW_WORKER_ORIGIN` to use a different backend. For Google
sign-in, configure the preview origin as described in the
[backend README](../backend/README.md).
