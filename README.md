# MyActivity

MyActivity is a personal task and project planner. The React web app runs on a
Cloudflare Worker backend.

## Run locally

Use Node 24 and pnpm 12.4.1.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open `http://localhost:5173` and sign in with a development email. The Worker
runs on `http://localhost:8787` and stores isolated state under
`apps/backend/.wrangler/local-dev/`.

For Expo Go, keep that command running and start the mobile app in another
terminal:

```sh
pnpm --filter @myactivity/mobile dev:go
```

Scan the QR code with Expo Go. The phone uses
`https://myactivity-dev-tunnel.prajwal.sh`, which must forward to
`http://localhost:5173`. Sign in with the same email on both devices. See the
[mobile setup](apps/mobile/README.md) for tunnel and network details.

To run the built web app with the same URLs and development data instead:

```sh
pnpm build
pnpm start
```

Stop `pnpm dev` before starting the built app. `pnpm dev:local` is an alias for
`pnpm dev`. The built preview is at `http://localhost:4173`; a forwarding server
on port 5173 keeps the phone's tunnel URL unchanged. To build production
deployment artifacts, use `pnpm build:production`; those artifacts do not contain
the development email login.

With isolated development running, add sample projects and tasks:

```sh
pnpm dev:seed
pnpm dev:seed --email you@example.test
pnpm dev:seed --email you@example.test --large
```

Sign in with the same email (default `demo@example.test`). Repeating the command
adds only missing sample records and preserves edits and tasks moved to Trash.
The `--large` option adds a wider range of projects, tasks, dates, and subtasks.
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
pnpm build:production
```

Use `pnpm --filter @myactivity/<app> <command>` to target a single app.
