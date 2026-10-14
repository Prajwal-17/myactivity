# ToDo

My personal task planner, built with React, Vinext and Cloudflare Workers.

Projects, weekly planning, list/board views, subtasks, dates, Markdown notes, private attachments and keyboard shortcuts. Works on desktop and mobile, with Google sign-in and offline PWA support.

## Setup

Requires Node 22.13+ and pnpm.

```sh
pnpm install
pnpm dev:local
```

Open `http://127.0.0.1:3000` and enter a development email. The same email reopens its local workspace; no Google setup or password is needed. D1/R2 data stays in `.wrangler/local-dev/`, separate from production. Delete that directory to reset it. Local sign-in is loopback-only and excluded from production builds.

## Environment

For Google sign-in locally, copy `.env.example` to `.dev.vars` and fill in `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `OWNER_EMAILS`, `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. Register `http://localhost:3000/api/auth/callback/google` as the OAuth redirect.

```sh
pnpm db:local
pnpm dev
```

`OWNER_EMAILS` limits sign-in to your verified Google accounts. Passwordless local development needs no environment file.

## Build and run

```sh
pnpm build
pnpm start
```

## Checks

```sh
pnpm exec playwright install chromium
pnpm test
pnpm check
pnpm lint
```

Vitest runs unit and browser checks, builds the app, starts local test servers and removes its temporary D1/R2 data. No running server or Google credentials are needed. For a system Chromium, set `BROWSER_EXECUTABLE_PATH`.

## Keyboard shortcuts

Open the in-app shortcut reference with `Alt+/`.

| Action | Shortcut |
| --- | --- |
| Add a task | `Alt+N` |
| Show or hide completed tasks | `H` |
| Toggle the sidebar | `⌘+B` / `Ctrl+B` |
| Navigate tasks | `↑` / `↓` |
| Open the selected task | `Enter` |
| Change the selected date in Week view | `←` / `→` |
| Save task changes | `⌘+Enter` / `Ctrl+Enter` |
| Close a dialog | `Esc` |

To reorder tasks with the keyboard, focus a task and press `Space` to pick it up. Move it with the arrow keys, then press `Space` to drop it or `Esc` to cancel.

## Deploy

Set your D1 database, R2 bucket, production `BETTER_AUTH_URL` and `OWNER_EMAILS` in `wrangler.jsonc`. Add `BETTER_AUTH_SECRET`, `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` with `pnpm exec wrangler secret put <NAME>`. Register your production `/api/auth/callback/google` URL with Google.

```sh
pnpm exec wrangler d1 migrations apply DB --remote
pnpm build
pnpm exec wrangler deploy --config dist/server/wrangler.json
```
