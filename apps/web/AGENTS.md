# Web

Follow the [root instructions](../../AGENTS.md) and [web design guide](../../DESIGN.md).

- Keep routes in `src/main.tsx`, feature composition in `src/features`, and
  reusable UI in `src/components`. Extend the existing primitives in
  `src/components/ui` and author web colors in the shared web tokens.
- Route task and project changes through `src/store.ts`. Preserve the
  account-scoped IndexedDB snapshot and outbox. Pause realtime connections
  while the tab is hidden or offline and retain cross-tab coordination.
- Use same-origin session cookies, workspace WebSockets, and private file
  requests. Keep the email sign-in UI limited to isolated development.
- Keep the service worker cache limited to the static shell and assets.
  Coordinate manifest, icon, and cache changes when updating PWA assets.
- Use the [web checks](README.md) for affected flows. Cover keyboard, touch,
  or offline recovery in browser tests when the change affects them.
