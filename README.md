# ToDo

ToDo is a personal task workspace inspired by Todoist. It uses the Next.js App Router conventions supported by Vinext and runs on Cloudflare Workers. Tasks and preferences live in D1; Google OAuth uses Better Auth.

Routes and layouts live in `src/app`; the interactive client interface is `src/TodoApp.tsx`. Shared UI components and browser-side helpers live in `src/components` and `src/lib`.

## Features

Inbox, Today, Upcoming, projects, search, list and board layouts, task notes, dates and times, sortable tasks and subtasks, completed history, archive and restore, keyboard shortcuts, and responsive mobile navigation are preserved from the source app. Google accounts are restricted to the verified `OWNER_EMAIL` identity.

## Local development

Use Node 22.13+ and pnpm. Configure `.dev.vars` with `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `OWNER_EMAIL`, `GOOGLE_CLIENT_ID`, and `GOOGLE_CLIENT_SECRET`. Register `http://localhost:3000/api/auth/callback/google` as a Google OAuth redirect for local sign-in. The auth URL must include the local origin.

```sh
pnpm install
pnpm db:local
pnpm dev
```

The app uses the existing `DB` D1 binding and one baseline migration in `drizzle/`, generated from `db/schema.ts` with `pnpm db:generate`. The migration keeps the existing D1 tables and workspace data. The API endpoints are `/api/me`, `/api/workspace`, and `/api/preferences`; OAuth uses `/api/auth/[...path]`.

Run `pnpm db:studio` to start Drizzle Studio for the local D1 database, then open the URL printed by the command. Run `pnpm db:local` first if the local database has not been initialized. Studio locates the app database in Wrangler's local state; if multiple matching local databases exist, set `DRIZZLE_STUDIO_DATABASE_PATH` to the SQLite file to open.

`PUT /api/workspace` saves a validated workspace with an expected revision. D1 updates the document and revision in one conditional statement, so another tab's save receives HTTP 409. Preferences are stored alongside the workspace and keep the source app's independent update behavior.

## Project commands

```sh
pnpm check
pnpm format
pnpm lint
pnpm build
```

This branch changes local code and the local D1 schema only. Production OAuth origins, Worker name, and D1 binding should be reviewed before any deployment.
