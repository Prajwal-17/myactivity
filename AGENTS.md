# Working on MyActivity

MyActivity is a personal task planner with a web app and an Expo mobile app sharing a Cloudflare backend. Read the app's `AGENTS.md` before changing it.

## Workspace

- `apps/web`: Vite SPA (React + TanStack Router) with a Hono API, Better Auth, D1 migrations, and R2 storage.
- `apps/mobile`: Expo Router/React Native app.
- `packages/shared/src/domain`: contracts, schemas, task trees, dates, ordering, and sync rules.
- `packages/shared/src/api`: authenticated transport, query definitions, and persistence.
- `packages/shared/src/design-tokens`: shared palettes, native colors, spacing, and motion.
- `packages/typescript-config`: shared TypeScript configuration; keep it independent.

Use `@myactivity/shared` subpath imports. Add common code to this package rather than creating another workspace for each concern. Keep platform APIs in the apps.

## Commands

Use Node 24 and pnpm 12.4.1. Install with `pnpm install --frozen-lockfile`.

- `pnpm dev`: web app; `pnpm dev:local`: isolated local backend and email sign-in.
- `pnpm build`: production web build.
- `pnpm check`, `pnpm lint`, `pnpm test`: workspace checks.
- `pnpm format`: repository formatting; verify with `pnpm exec oxfmt --check .`.

Run app-specific commands with `pnpm --filter @myactivity/web <command>` or `pnpm --filter @myactivity/mobile <command>`. Run formatting, lint, type checks, and relevant tests before committing. After dependency or platform changes, also verify app builds/exports.

## Code conventions

Keep routes and providers small. Organize mobile code by feature; extract stateful workflows into hooks and cohesive UI sections into named components. Use PascalCase for components and kebab-case for utilities and hooks. Avoid wrapper modules that only re-export another module.

Preserve task hierarchy, ordering, explicit saves, local-first rendering, durable queued writes, optimistic rollback/retry, and account isolation. Keep sync paused while backgrounded/offline and never store credentials in workspace caches. Native sessions belong in SecureStore; browser sessions use cookies. Keep email entry gated to development clients and the isolated development backend, served only on loopback or the explicit `myactivity-dev-tunnel.prajwal.sh` tunnel. Production builds must exclude the backend bypass. Never commit credentials or change production bindings/data as part of routine cleanup.

The visual identity is a Google Calendar–class dark calendar with an Any.do-inspired sunken rail: three graphite planes (rail `#0e0f10` < canvas `#131314` < raised `#28292d`), hairline separators, one blue accent for today/selection/actions, project colors as data on blocks and chips, Geist with tabular times, green completion, and restrained functional motion. Author colors in `packages/shared/src/design-tokens/styles/tokens.css`, then run `pnpm --filter @myactivity/shared generate`; do not edit generated palettes directly. `apps/web/DESIGN.md` records the built system.

Keep tests focused on behavior and failure recovery. Do not track screenshots, evidence folders, test outputs, generated native projects, or historical implementation reports. Keep READMEs limited to setup and everyday commands. Preserve third-party license notices.
