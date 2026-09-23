# Thread

Thread is a personal task workspace inspired by Todoist. This branch ports the original React interface from `/mnt/hdd/code/ai-slop/todo` into Vinext on Cloudflare Workers. Tasks and preferences live in D1; Google OAuth uses Better Auth. The original Bun server and password login are not part of this app.

## Features

Inbox, Today, Upcoming, projects, search, list and board layouts, task notes, dates and times, sortable tasks and subtasks, completed history, archive and restore, keyboard shortcuts, responsive mobile navigation, and a sample demo workspace are preserved from the source app. The demo saves to D1 for 30 days using a separate HTTP-only cookie. Google accounts are restricted to the verified `OWNER_EMAIL` identity.

## Local development

Use Node 22.13+ and pnpm. Configure `.dev.vars` with `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `OWNER_EMAIL`, `GOOGLE_CLIENT_ID`, and `GOOGLE_CLIENT_SECRET`. Register `http://localhost:3000/api/auth/callback/google` as a Google OAuth redirect for local sign-in. The auth URL must include the local origin.

```sh
pnpm install
pnpm db:local
pnpm dev
```

The app uses the existing `DB` D1 binding and the additive `drizzle-v2/0002_thread.sql` migration. Earlier ToDo tables remain intact; the Thread workspace is stored separately in `thread_workspaces`. The Vinext endpoints are `/api/me`, `/api/demo`, `/api/workspace`, `/api/preferences`, and `/api/logout`. The OAuth handler remains at `/api/auth/[...path]`. The previous `/api/v2` routes are no longer exposed.

`PUT /api/workspace` saves a validated workspace with an expected revision. D1 updates the document and revision in one conditional statement, so another tab's save receives HTTP 409. Preferences are stored alongside the workspace and keep the source app's independent update behavior.

## Checks

```sh
pnpm check
pnpm build
# With pnpm dev running after pnpm db:local:
pnpm test:thread
pnpm test:browser
```

The source database contains only a temporary demo account. Fresh demo sessions use the original sample workspace in `src/demo.ts`; no private user data is imported. This branch changes local code and the local D1 schema only. Production OAuth origins, Worker name, and D1 binding should be reviewed before any deployment.
