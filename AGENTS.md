# Working on MyActivity

MyActivity is a personal task planner with a web app and an Expo mobile app sharing a Cloudflare backend. Read the app's `AGENTS.md` before changing it.

## Workspace

- `apps/web`: React and Vite SPA, PWA assets, and browser workspace cache.
- `apps/backend`: Hono Cloudflare Worker, Better Auth, workspace Durable Object, D1 migrations, and R2 storage.
- `apps/mobile`: Expo Router/React Native app.
- `packages/shared/src/domain`: contracts, schemas, task trees, dates, ordering, and optimistic edit rules.
- `packages/shared/src/api`: workspace WebSocket protocol, authenticated HTTP transport, queries, and the local outbox.
- `packages/shared/src/design-tokens`: shared palettes, native colors, spacing, and motion.
- `packages/typescript-config`: shared TypeScript configuration; keep it independent.

Use `@myactivity/shared` subpath imports. Add common code to this package rather than creating another workspace for each concern. Keep platform APIs in the apps.

## Commands

Use Node 24 and pnpm 12.4.1. Install with `pnpm install --frozen-lockfile`.

- `pnpm dev`: Vite app and local Worker; `pnpm dev:local`: isolated local backend and email sign-in.
- `pnpm build`: production web build and Worker packaging dry run.
- `pnpm check`, `pnpm lint`, `pnpm test`: workspace checks.
- `pnpm format`: repository formatting; verify with `pnpm exec oxfmt --check .`.

Run app-specific commands with `pnpm --filter @myactivity/web <command>`, `pnpm --filter @myactivity/backend <command>`, or `pnpm --filter @myactivity/mobile <command>`. Run formatting, lint, type checks, and relevant tests before committing. After dependency or platform changes, also verify app builds/exports.

## Code conventions

Keep routes and providers small. Organize mobile code by feature; extract stateful workflows into hooks and cohesive UI sections into named components. Use PascalCase for components and kebab-case for utilities and hooks. Avoid wrapper modules that only re-export another module.

Preserve task hierarchy, ordering, explicit saves, local-first rendering, durable queued writes, optimistic rollback/retry, and account isolation. Keep workspace connections paused while backgrounded/offline and never store credentials in workspace caches. Native sessions belong in SecureStore; browser sessions use cookies. Keep email entry gated to development clients and the isolated development backend, served only on loopback or the explicit `myactivity-dev-tunnel.prajwal.sh` tunnel. Production builds must exclude the backend bypass. Never commit credentials or change production bindings/data as part of routine cleanup.

The visual identity uses Geist, off-white/graphite surfaces, restrained lime actions, green completion, colored project labels, and flat task rows. Author colors in `packages/shared/src/design-tokens/styles/tokens.css`, then run `pnpm --filter @myactivity/shared generate`; do not edit generated palettes directly.

Keep tests focused on behavior and failure recovery. Do not track screenshots, evidence folders, test outputs, generated native projects, or historical implementation reports. Keep READMEs limited to setup and everyday commands. Preserve third-party license notices.
