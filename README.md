# ToDo

ToDo is a personal task manager built with the Next.js App Router conventions supported by Vinext and deployed on Cloudflare Workers. Projects, tasks, journal entries, saved reviews, and private attachment metadata live in D1; attachment bytes live in the private R2 bucket. Google OAuth uses Better Auth.

Routes and layouts live in `src/app`, using the Next.js App Router APIs through the existing Vinext/Cloudflare runtime. `/` redirects to `/week`; `/someday` and `/projects/[projectId]` are separate page routes. Calendar Journal lives at `/calendar`, with an unscheduled question list at `/curiosity`. Navigation uses `next/navigation`, including browser back/forward and direct links.

Frontend structure:

- `src/app/layout.tsx` owns the document; `providers.tsx` owns client providers, authentication boot, and service-worker registration.
- `src/app/(workspace)` contains thin route entry points.
- `src/features/workspace` composes the workspace, header, shortcut dialog, drag-and-drop hook, route helpers, and session state. Routes own the active destination; the task store does not duplicate it.
- `src/features/projects` and `src/features/account` provide the full-page mobile project directory and account settings at `/projects` and `/account`.
- `src/features/week` contains the selected-day list and board date column.
- `src/features/journal` owns the month calendar, weekly intentions and day notes, recorded evidence, frozen reviews, date helpers, owner-keyed queries, save registry, and journal repository. `src/features/curiosity` owns question capture and deliberate reuse.
- `src/features/attachments` contains file metadata helpers and the interactive image preview.
- `src/components` contains reusable task/project editors and UI compositions; `src/components/ui` contains shared primitives.
- `src/lib` contains browser-side utilities and task algorithms; `src/store.ts` owns workspace data and mutations.

Keep route files thin, feature behavior beside its UI, and shared primitives free of feature state. Session preferences stay in `WorkspaceSession`, so route navigation preserves the selected week, layouts, completion setting, and sidebar state. They reset on a fresh load.

## Features

Someday, Today, Upcoming, projects, list and board layouts, task notes, dates and times, sortable tasks and subtasks, inline completed tasks, archive and restore, private file attachments, keyboard shortcuts, and responsive mobile navigation are available. Calendar Journal adds a complete month grid and monthly focus, undated draft intentions with explicit Set intentions, independent dated plan notes, actual progress/accomplishment records, explicit achievement and Undo, chosen carry targets, and saved weekly/monthly review revisions. Curiosity questions remain unscheduled until deliberately used as an intention. Include completed tasks copies only selected completions, once per task, with their original labels and India-local dates. Earlier Markdown weekly notes remain accessible without conversion. Google sign-in is restricted to the verified accounts in `OWNER_EMAILS`. Each account sees only its own projects, tasks, and attachments.

## Local development

Use Node 22.13+ and pnpm. Configure `.dev.vars` with `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `OWNER_EMAILS`, `GOOGLE_CLIENT_ID`, and `GOOGLE_CLIENT_SECRET`. `OWNER_EMAILS` is a comma-separated allowlist of verified Google account addresses. Register `http://localhost:3000/api/auth/callback/google` as a Google OAuth redirect for local sign-in. The auth URL must include the local origin.

```sh
pnpm install
pnpm db:local
pnpm dev
```

After signing in once locally, `pnpm db:seed-demo` adds a repeatable sample workspace to the first local account. The sample covers unscheduled, overdue, timed, completed, parent/subtask, multi-project, archived-project, and weekly plan/review states. The command always targets Wrangler's local D1 database and never writes to production.

The app uses the `DB` D1 binding and versioned migrations in `drizzle/`, generated from `db/schema.ts` with `pnpm db:generate`. The Calendar Journal migration is additive and preserves existing tasks, attachments, accounts, and weekly notes. Apply pending migrations with `pnpm db:local`. The resource API exposes `/api/projects`, `/api/tasks`, task attachment routes under `/api/tasks/:id/attachments`, and private attachment routes under `/api/attachments/:id`. Journal resources use `/api/journal` for weeks/intentions, day notes, records, months/focus, curiosity, and review revisions. Writes use owner isolation, expected revisions, and persisted operation IDs for retry deduplication. Atomic D1 batches reject stale preconditions before any constituent write can persist. OAuth uses `/api/auth/[...path]`.

Run `pnpm db:studio` to start Drizzle Studio for the local D1 database, then open the URL printed by the command. Run `pnpm db:local` first if the local database has not been initialized. Studio locates the app database in Wrangler's local state; if multiple matching local databases exist, set `DRIZZLE_STUDIO_DATABASE_PATH` to the SQLite file to open.

Dates and times are stored as India-local values using `Asia/Kolkata`; timezone selection is not stored per account or task. Each attachment is limited to 30 MB and is streamed to R2. Its filename, media type, size, and R2 object key are stored in D1, never the file bytes.

## Browser regression checks

With the dev server running at `http://127.0.0.1:3000`, run:

```sh
pnpm exec playwright install chromium
pnpm test:browser
pnpm test:journal
pnpm test:week
```

Set `BROWSER_BASE_URL` for another local origin. The suite intercepts all API requests with isolated fixtures; it never signs in or changes a real workspace. It checks desktop/mobile editor geometry, scrolling, touch expansion, save/reload, date/time scheduling, failure recovery, attachment actions, page view options, completed-task visibility, and inline subtasks. Screenshots are saved in `outputs/editor-browser/`. Phone coverage uses Chromium touch emulation, not a physical device or its software keyboard.

Journal fixtures use a separate in-memory SQLite/D1 database and intercept every API call. They exercise month/week/review at 1440, 768, and 390 pixels in both themes, draft commitment, evidence and achievement, carry retry, frozen revisions, curiosity, task import deduplication, failure recovery, keyboard navigation, and long editors. Screenshots go to `outputs/journal-browser/`. Run `pnpm test:journal:unit` for the journal repository/date/save-registry checks.

Journal editors save explicitly. Closing retains a draft within the current account session; Discard clears it. Resource queues serialize related saves and allow independent writes. Failed writing exposes Retry, unsaved writing participates in unload/sign-out protection, and switching accounts clears drafts and caches. Reviews use persisted writing and require other editor drafts to be saved or discarded first; earlier saved versions remain unchanged after corrections.

## Project commands

```sh
pnpm check
pnpm format
pnpm lint
pnpm test
pnpm build
```

The Worker name is `todo-v2`; the deployment name is unchanged. Review the configured OAuth origins, allowlist, D1 ID, and R2 bucket before deploying.
