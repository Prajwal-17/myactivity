# ToDo

ToDo is a personal task manager built with the Next.js App Router conventions supported by Vinext and deployed on Cloudflare Workers. Projects, tasks, and private attachment metadata live in D1; attachment bytes live in the private R2 bucket. Google OAuth uses Better Auth.

Routes and layouts live in `src/app`; the interactive client interface is `src/TodoApp.tsx`. Shared UI components and browser-side helpers live in `src/components` and `src/lib`.

## Features

Someday, Today, Upcoming, projects, search, list and board layouts, task notes, dates and times, sortable tasks and subtasks, completed history, archive and restore, private file attachments, keyboard shortcuts, and responsive mobile navigation are available. Google sign-in is restricted to the verified accounts in `OWNER_EMAILS`. Each account sees only its own projects, tasks, and attachments.

## Developer planning

Mark tasks **For AI agent** in their Plan settings or task actions. The badge records intended handoff; it does not start an agent. Use **Copy task list with subtasks** in the page header, or **Copy task text** in task actions, to paste Markdown checklists and notes into an agent prompt.

**Duplicate with subtasks** creates a fresh task in the chosen project or Someday. Notes and AI intent are copied; dates, completion, and cancellation are reset for the whole tree. Attachments remain with the original.

Set one **Weekly goal** above Today or Week, and link tasks from their Plan settings. Progress counts linked top-level tasks, excluding canceled tasks. Week navigation lets you review and edit earlier goals; week boundaries follow Monday in Asia/Kolkata.

Choose **Won’t do** to preserve a task and its subtasks with an optional reason. They leave active lists, boards, counts, and the extension. Open **Won’t do history** from the page header to view or restore them, including their notes and attachments.

Run `pnpm db:local` to apply the additive planning migration locally. Apply migrations to the production D1 database before deploying code that uses the new fields and weekly goals.

## Local development

Use Node 22.13+ and pnpm. Configure `.dev.vars` with `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `OWNER_EMAILS`, `GOOGLE_CLIENT_ID`, and `GOOGLE_CLIENT_SECRET`. `OWNER_EMAILS` is a comma-separated allowlist of verified Google account addresses. Register `http://localhost:3000/api/auth/callback/google` as a Google OAuth redirect for local sign-in. The auth URL must include the local origin.

```sh
pnpm install
pnpm db:local
pnpm dev
```

The app uses the `DB` D1 binding and a single initial migration in `drizzle/`, generated from `db/schema.ts` with `pnpm db:generate`. The reset intentionally replaces the old D1 schema and data. The resource API exposes `/api/projects`, `/api/tasks`, task attachment routes under `/api/tasks/:id/attachments`, and private attachment routes under `/api/attachments/:id`. OAuth uses `/api/auth/[...path]`.

Run `pnpm db:studio` to start Drizzle Studio for the local D1 database, then open the URL printed by the command. Run `pnpm db:local` first if the local database has not been initialized. Studio locates the app database in Wrangler's local state; if multiple matching local databases exist, set `DRIZZLE_STUDIO_DATABASE_PATH` to the SQLite file to open.

Dates and times are stored as India-local values using `Asia/Kolkata`; timezone selection is not stored per account or task. Each attachment is limited to 30 MB and is streamed to R2. Its filename, media type, size, and R2 object key are stored in D1, never the file bytes.

## Browser regression checks

With the dev server running at `http://127.0.0.1:3000`, run:

```sh
pnpm exec playwright install chromium
pnpm test:browser
```

Set `BROWSER_BASE_URL` for another local origin. Set `BROWSER_EXECUTABLE_PATH` to use an already installed Chromium executable instead of downloading the Playwright browser. Set `BROWSER_SUITE=developer`, `editor`, or `tasks` to run a focused browser suite; the default runs all three. The suite intercepts all API requests with isolated fixtures; it never signs in or changes a real workspace. It checks desktop/mobile editor geometry, scrolling, touch expansion, save/reload, date/time scheduling, failure recovery, attachment actions, and inline subtasks. Screenshots are saved in `outputs/editor-browser/`. Phone coverage uses Chromium touch emulation, not a physical device or its software keyboard.

## Project commands

```sh
pnpm check
pnpm format
pnpm lint
pnpm build
```

The Worker name is `todo-v2`; the deployment name is unchanged. Review the configured OAuth origins, allowlist, D1 ID, and R2 bucket before deploying.
