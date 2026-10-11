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

Use Node 22.13+ and pnpm. For passwordless local development:

```sh
pnpm install
pnpm dev:local
```

Open `http://127.0.0.1:3000`, enter any development email, and choose **Open local workspace**. The same email (trimmed and case-insensitive) reopens that email's local workspace; another email gets a separate workspace. No Google setup, password, auth secret, or `.dev.vars` file is needed. This does not open an existing production workspace or copy production records. Use synthetic addresses such as `alice@example.test`.

The command migrates a separate local D1 database and starts the development server on loopback. `dev-local/wrangler.jsonc` contains only dummy/local resource names, with remote bindings disabled. D1 and R2 persist under `.wrangler/local-dev/`; stop the server and remove that directory to reset this development data. Existing `.wrangler/state` data is untouched. Local sign-out revokes the server-side session; its separate HttpOnly, SameSite=Strict cookie expires after 24 hours.

The bypass requires a compile-time gate set only by `vinext dev` with `TODO_LOCAL_DEV=1`, the isolated local config, an explicit development runtime marker, an HTTP loopback hostname, and same-origin sign-in/sign-out requests. Every production build sets the gate to false even if `TODO_LOCAL_DEV=1` is present. Production ignores local cookies, rejects `/api/auth/local`, and continues using the existing Google owner allowlist. Never expose this passwordless development server through a public tunnel or shared host.

For the existing Google OAuth development flow, configure `.dev.vars` with `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `OWNER_EMAILS`, `GOOGLE_CLIENT_ID`, and `GOOGLE_CLIENT_SECRET`, then run `pnpm db:local` and `pnpm dev`. `OWNER_EMAILS` is a comma-separated allowlist of verified Google accounts. Register `http://localhost:3000/api/auth/callback/google` as the OAuth redirect and include the local origin in the auth URL. These commands use the original local state, separately from `dev:local`.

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

For real local D1/R2 integration, run `pnpm dev:local` and then `pnpm test:local` and `pnpm test:local-features`. These create synthetic `@example.test` workspaces in the isolated local database. They test same-email persistence, separate-email access, session revocation, project/task workflows, and real file uploads/downloads. `TESTING.md` records the actual coverage and remaining limits.

To verify that production cannot enable local sign-in, deliberately build with the opt-in flag and serve the output locally with hostile runtime flags:

```sh
TODO_LOCAL_DEV=1 pnpm build
pnpm exec wrangler dev --config dist/server/wrangler.json --local --ip 127.0.0.1 --port 4173 --persist-to /tmp/todo-production-check --var LOCAL_DEV_MODE:isolated-local --var NODE_ENV:development
# In another terminal:
BROWSER_BASE_URL=http://127.0.0.1:4173 pnpm test:production-auth
```

This checks the generated JavaScript contains neither the local session implementation nor the local sign-in UI, then tries direct requests, forged cookies, resource access, and client tampering. The server above emulates production locally; it does not deploy or access remote resources. Set `BROWSER_EXECUTABLE_PATH` when using a system Chromium installation.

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
