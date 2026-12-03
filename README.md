# MyActivity

MyActivity is a personal task and project planner. The React web app runs on a
Cloudflare Worker backend.

## Run locally

Use Node 24 and pnpm 12.4.1.

```sh
pnpm install --frozen-lockfile
pnpm dev:local
```

Open `http://localhost:5173` and sign in with a development email. The Worker
runs on `http://localhost:8787` and stores isolated state under
`apps/backend/.wrangler/local-dev/`.

With isolated development running, add sample projects and tasks:

```sh
pnpm dev:seed
pnpm dev:seed --email you@example.test
```

Sign in with the same email (default `demo@example.test`). Repeating the command
adds only missing sample records and preserves edits and tasks moved to Trash.
Use `--url http://localhost:8788` for another local backend port. Seeding refuses
production mode and non-loopback backends.

- [Web checks and preview](apps/web/README.md)
- [Backend setup and Google sign-in](apps/backend/README.md)
- [Web design guide](DESIGN.md)

## Verify

Run from the repository root. Install Chromium once for browser tests.

```sh
pnpm exec oxfmt --check .
pnpm --filter @myactivity/web exec playwright install chromium
pnpm check
pnpm lint
pnpm test
pnpm build
```

Use `pnpm --filter @myactivity/<app> <command>` to target a single app.
