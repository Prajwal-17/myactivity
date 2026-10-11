# ToDo

ToDo is a personal task manager built with the Next.js App Router conventions supported by Vinext and deployed on Cloudflare Workers. Projects, tasks, and private attachment metadata live in D1; attachment bytes live in the private R2 bucket. Google OAuth uses Better Auth.

Routes and layouts live in `src/app`, using the Next.js App Router APIs through the existing Vinext/Cloudflare runtime. `/` checks the session before redirecting to `/sign-in` or `/week`; `/someday`, `/projects`, `/projects/[projectId]`, and `/account` are separate page routes. Protected deep links return to their original destination after sign-in. Week dates and task-page layouts are represented by the `date` and `layout` query parameters and survive refresh and browser history navigation. Navigation uses `next/navigation`, including browser back/forward and direct links.

Frontend structure:

- `src/app/layout.tsx` owns the document; `providers.tsx` owns client providers, authentication boot, and service-worker registration.
- `src/app/(workspace)` contains thin route entry points.
- `src/features/workspace` composes the workspace, header, shortcut dialog, drag-and-drop hook, route helpers, and session state. Routes own the active destination; the task store does not duplicate it.
- `src/features/projects` and `src/features/account` provide the full-page mobile project directory and account settings at `/projects` and `/account`.
- `src/features/week` contains the selected-day list and board date column.
- `src/features/attachments` contains file metadata helpers and the interactive image preview.
- `src/components` contains reusable task/project editors and UI compositions; `src/components/ui` contains shared primitives.
- `src/lib` contains browser-side utilities and task algorithms; `src/store.ts` owns workspace data and mutations.

Keep route files thin, feature behavior beside its UI, and shared primitives free of feature state. Week dates and layouts are read from the URL by `WorkspaceSession`. Completion and sidebar preferences stay in the session and reset on a fresh load.

## Features

Someday, Today, Upcoming, projects, list and board layouts, task notes, dates and times, sortable tasks and subtasks, inline completed tasks, archive and restore, private file attachments, keyboard shortcuts, and responsive mobile navigation are available. Google sign-in is restricted to the verified accounts in `OWNER_EMAILS`. Each account sees only its own projects, tasks, and attachments.

## Local development

Use Node 22.13+ and pnpm. Configure `.dev.vars` with `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `OWNER_EMAILS`, `GOOGLE_CLIENT_ID`, and `GOOGLE_CLIENT_SECRET`. `OWNER_EMAILS` is a comma-separated allowlist of verified Google account addresses. Register `http://localhost:3000/api/auth/callback/google` as a Google OAuth redirect for local sign-in. The auth URL must include the local origin.

```sh
pnpm install
pnpm db:local
pnpm dev
```

After signing in once locally, `pnpm db:seed-demo` adds a repeatable sample workspace to the first local account. The sample covers unscheduled, overdue, timed, completed, parent/subtask, multi-project, archived-project, and weekly plan/review states. The command always targets Wrangler's local D1 database and never writes to production.

The app uses the `DB` D1 binding and a single initial migration in `drizzle/`, generated from `db/schema.ts` with `pnpm db:generate`. The reset intentionally replaces the old D1 schema and data. The resource API exposes `/api/projects`, `/api/tasks`, task attachment routes under `/api/tasks/:id/attachments`, and private attachment routes under `/api/attachments/:id`. OAuth uses `/api/auth/[...path]`.

Run `pnpm db:studio` to start Drizzle Studio for the local D1 database, then open the URL printed by the command. Run `pnpm db:local` first if the local database has not been initialized. Studio locates the app database in Wrangler's local state; if multiple matching local databases exist, set `DRIZZLE_STUDIO_DATABASE_PATH` to the SQLite file to open.

Dates and times are stored as India-local values using `Asia/Kolkata`; timezone selection is not stored per account or task. Each attachment is limited to 30 MB and is streamed to R2. Its filename, media type, size, and R2 object key are stored in D1, never the file bytes.

## Browser regression checks

With the dev server running at `http://127.0.0.1:3000`, run:

```sh
pnpm exec playwright install chromium
pnpm test:browser
pnpm test:startup
```

Set `BROWSER_BASE_URL` for another local origin. The suite intercepts all API requests with isolated fixtures; it never signs in or changes a real workspace. It checks desktop/mobile editor geometry, scrolling, touch expansion, save/reload, date/time scheduling, failure recovery, attachment actions, page view options, completed-task visibility, and inline subtasks. Screenshots are saved in `outputs/editor-browser/`. Phone coverage uses Chromium touch emulation, not a physical device or its software keyboard.

## Project commands

```sh
pnpm check
pnpm format
pnpm lint
pnpm build
```

The Worker name is `todo-v2`; the deployment name is unchanged. Review the configured OAuth origins, allowlist, D1 ID, and R2 bucket before deploying.

Run `pnpm test:pwa` against `pnpm start` (set `BROWSER_BASE_URL` when using another port) to check installed icon decoding and offline route/sign-in refresh.

App branding uses `public/favicon.svg` as the source for the in-app mark, browser tab, and installed PWA icons. Run `pnpm icons` after editing it (requires Playwright Chromium). Maskable and Apple icons use an opaque background with the mark inside the maskable safe area. Versioned icon URLs and service-worker caches refresh existing installations.
