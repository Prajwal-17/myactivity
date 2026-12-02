# Web app

Follow the root `AGENTS.md`. This app is a React single-page application built with Vite 8.

- Define browser routes in `src/main.tsx`. Put feature compositions in `src/features` and reusable UI in `src/components`.
- Import cross-platform rules directly from `@myactivity/shared/domain` and transport from `@myactivity/shared/api`.
- Keep server code and credentials in `apps/backend`. The browser uses the same origin for session cookies, workspace WebSockets, and private file transfers.
- Preserve the PWA assets and existing web behavior when changing shared code. Use the shared CSS palette.

From the repository root:

```sh
pnpm dev:local
pnpm --filter @myactivity/web check
pnpm --filter @myactivity/web lint
pnpm --filter @myactivity/web test:unit
pnpm --filter @myactivity/web build
```

`pnpm --filter @myactivity/web test` also runs the isolated browser suite, which requires Chromium. Test data stays local. Do not commit screenshots or runner output.
