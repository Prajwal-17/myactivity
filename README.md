# ToDo

ToDo is a personal task manager built with the Next.js App Router conventions supported by Vinext and deployed on Cloudflare Workers. Projects, tasks, and private attachment metadata live in D1; attachment bytes live in the private R2 bucket. Google OAuth uses Better Auth.

Routes and layouts live in `src/app`, using the Next.js App Router APIs through the existing Vinext/Cloudflare runtime. `/` redirects to `/week`; `/calendar`, `/curiosity`, `/someday` and `/projects/[projectId]` are separate page routes. Navigation uses `next/navigation`, including browser back/forward and direct links.

Frontend structure:

- `src/app/layout.tsx` owns the document; `providers.tsx` owns client providers, authentication boot, and service-worker registration.
- `src/app/(workspace)` contains thin route entry points.
- `src/features/workspace` composes the workspace, header, shortcut dialog, drag-and-drop hook, route helpers, and session state. Routes own the active destination; the task store does not duplicate it.
- `src/features/projects` and `src/features/account` provide the full-page mobile project directory and account settings at `/projects` and `/account`.
- `src/features/week` contains the selected-day list and board date column.
- `src/features/planning` owns Calendar month/week ranges, outcomes, review snapshots, and ordered planning writes; `src/features/curiosity` owns question capture and explicit exploration.
- `src/features/attachments` contains file metadata helpers and the interactive image preview.
- `src/components` contains reusable task/project editors and UI compositions; `src/components/ui` contains shared primitives.
- `src/lib` contains browser-side utilities and task algorithms; `src/store.ts` owns workspace data and mutations.

Keep route files thin, feature behavior beside its UI, and shared primitives free of feature state. Session preferences stay in `WorkspaceSession`, so route navigation preserves the selected week, layouts, completion setting, and sidebar state. They reset on a fresh load.

## Features

Someday, Today, Upcoming, projects, list and board layouts, task notes, dates and times, sortable tasks and subtasks, inline completed tasks, archive and restore, private file attachments, keyboard shortcuts, and responsive mobile navigation are available. Google sign-in is restricted to the verified accounts in `OWNER_EMAILS`. Each account sees only its own resources.

Calendar is a separate planning workspace. Select one day, a date range, or complete Monday–Sunday weeks, then write a title. Month boxes wrap across rows; desktop handles move and resize them, while the range picker offers keyboard and touch alternatives. Week shows outcomes without requiring specific work days, with optional supporting work. Monthly focus and curiosity capture remain small, independent surfaces; Explore deliberately creates a week outcome while preserving the question.

Original intentions survive text edits and moves. Moving a range's start across weeks creates a linked successor; completion records an independent actual date. Plan and Done views use intended and actual dates respectively. Week and month reviews compare intentions with accomplishments, allow unexpected work and deliberate task imports, and save immutable server snapshots as numbered revisions. Closing a weekly review requires Move or Drop for ended unfinished intentions; drafts and continuing ranges remain open. Earlier weekly Markdown notes stay available read-only. Planning saves participate in the shared saving indicator, sign-out guard, and pending-write warning.

## Local development

Use Node 22.13+ and pnpm. Configure `.dev.vars` with `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `OWNER_EMAILS`, `GOOGLE_CLIENT_ID`, and `GOOGLE_CLIENT_SECRET`. `OWNER_EMAILS` is a comma-separated allowlist of verified Google account addresses. Register `http://localhost:3000/api/auth/callback/google` as a Google OAuth redirect for local sign-in. The auth URL must include the local origin.

```sh
pnpm install
pnpm db:local
pnpm dev
```

After signing in once locally, `pnpm db:seed-demo` adds a repeatable sample workspace to the first local account. The sample covers unscheduled, overdue, timed, completed, parent/subtask, multi-project, archived-project, and weekly plan/review states. The command always targets Wrangler's local D1 database and never writes to production.

The app uses the `DB` D1 binding and ordered migrations in `drizzle/`, generated from `db/schema.ts` with `pnpm db:generate`. Calendar adds `0002_calendar_board.sql` without rewriting task, attachment, or weekly-note data. Apply migrations with `pnpm db:local` before local use. The resource API exposes `/api/projects`, `/api/tasks`, task attachment routes under `/api/tasks/:id/attachments`, and private attachment routes under `/api/attachments/:id`. Planning routes live under `/api/planning` for month/week reads, item edits/moves/resolution, focus, accomplishments, review revisions, and curiosity. OAuth uses `/api/auth/[...path]`.

Run `pnpm db:studio` to start Drizzle Studio for the local D1 database, then open the URL printed by the command. Run `pnpm db:local` first if the local database has not been initialized. Studio locates the app database in Wrangler's local state; if multiple matching local databases exist, set `DRIZZLE_STUDIO_DATABASE_PATH` to the SQLite file to open.

Dates and times are stored as India-local values using `Asia/Kolkata`; timezone selection is not stored per account or task. Each attachment is limited to 30 MB and is streamed to R2. Its filename, media type, size, and R2 object key are stored in D1, never the file bytes.

## Browser regression checks

With the dev server running at `http://127.0.0.1:3000`, run:

```sh
pnpm exec playwright install chromium
pnpm test:browser
```

Set `BROWSER_BASE_URL` for another local origin. The suite intercepts all API requests with isolated fixtures; it never signs in or changes a real workspace. It checks desktop/mobile editor geometry, scrolling, touch expansion, save/reload, date/time scheduling, failure recovery, attachment actions, page view options, completed-task visibility, and inline subtasks. Screenshots are saved in `outputs/editor-browser/`. Phone coverage uses Chromium touch emulation, not a physical device or its software keyboard.

Run `pnpm test:planning` and `pnpm test:week` against the same local server for Calendar and existing Week regressions. Calendar browser traffic exercises the actual authenticated route handlers against isolated in-memory SQLite/D1 fixtures at 1440px, 768px, and 390px. It covers range selection and editing, save/reload and retries, overflow, original/actual history, review revisions, task imports, curiosity, both themes, and reduced motion. Screenshots go to `outputs/planning-browser/`. Set `BROWSER_EXECUTABLE_PATH` to use an installed Chromium instead of Playwright's browser download.

## Project commands

```sh
pnpm check
pnpm format
pnpm lint
pnpm test
pnpm build
```

The Worker name is `todo-v2`; the deployment name is unchanged. Review the configured OAuth origins, allowlist, D1 ID, and R2 bucket before deploying.
