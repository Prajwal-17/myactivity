# ToDo

A personal, dark weekly planner inspired by Tweek. The product name is used in the browser tab only. Week is the default working surface; the ruled day calendar remains available through a view switch. Its Monday–Friday columns, stacked weekend, and shared **Someday** list stack vertically on mobile.

## Week view

The default **Week** view has one focus line and one list. **Now** marks the task currently in progress. Add tasks directly to the list; move things out of sight to the collapsed **Later** list from the task menu. Unfinished options from past weeks also stay in Later until chosen again. A reminder returns a task to the weekly list for review without making it current work. Completed tasks sit in collapsed **Done**.

Use **Days** only when work belongs on a date. A subtask can have its own work day within the parent feature's week. The optional **Planning** area in the task editor holds commitment and due date settings; unfinished commitments remain visible across weeks. Focus, task status, and reminders persist in local development D1 and in the browser's offline outbox.

Built with React, Tailwind CSS, Motion, Zustand, dnd-kit, Better Auth, Drizzle, Cloudflare Workers, and D1. Native route handlers in `app/api/` provide the backend; Drizzle queries the D1 binding directly. Vinext provides the React build and Next.js App Router integration. The app deploys directly to your own Cloudflare Worker and D1 database.

## Use

- Type on a blank line and press Enter or move focus away to save. Ctrl/Cmd+Enter adds a line within a task.
- Paste a task, list, or Markdown into a blank task input. Every nonempty line becomes a peer task; indentation never creates nesting. Bullets, headings, and checked Markdown items are understood. Paste on the calendar background goes to Someday.
- Task rows stay on one line and truncate long titles with an ellipsis. A note icon appears before the title. Click a task to open its compact editor. Edit the title and notes, attach images, select a date, or manage subtasks. Notes and image icons appear next to the task on the calendar.
- Subtasks have exactly one level. They appear in the editor and, when given a work day, on that day in Days. A circular progress indicator on the parent shows completed and remaining subtasks.
- Drag task text to reorder or move between days and Someday; on touchscreens, hold the text briefly before dragging. Subtasks stay attached to the feature and can each have their own work day. Drag subtasks to reorder within the editor. Keyboard users press Space, use arrow keys, then Space to drop or Escape to cancel.
- Delete from the task editor or the bin on the right of a subtask. Undo stays inside the editor for subtasks and appears in a compact notification for tasks. It restores the deletion without reverting later edits. Desktop supports multi-selection; mobile keeps tap-to-open and touch drag.
- Calendar completion controls sit on the right and appear on hover or keyboard focus on desktop; they stay visible on touch devices. Subtask completion sits on the left, with a separate bin on the right. Completed titles are struck through; the control's tooltip records the completion date. Click the control to reopen. Use the account menu to hide completed tasks.
- Changes save to browser storage and sync automatically. Explicit Retry resolves paused conflicts; sign-in and existing offline/image support are retained.

### Fresh database baseline

`drizzle/0000_initial.sql` is the single initial migration for a **new, empty D1 database**. It creates the current task, image metadata and authentication schema, including one-level subtask triggers. It replaces the previous migration history and must not be applied over the old schema. The reset also starts a new browser offline storage namespace so old queued edits are not restored into the fresh database.

If you recreate D1, update `database_id` in `wrangler.jsonc` before running `pnpm deploy`. This command applies the migration, builds and deploys in that order. Sign in again after the reset. Keep the existing Worker secrets and R2 binding.

### Planner modules

`app/page.tsx` is the route entry. `components/planner/` separates the session/offline gate (`planner-app`), Google sign-in (`sign-in`), navigation/account menu (`week-header`), task editor (`task-dialog`), and weekly orchestration (`planner`). Persistence remains in `hooks/use-planner.ts`; optional browser tool registration lives in `hooks/use-planner-tools.ts`.

## Authentication

Google OAuth is provided by Better Auth. `BETTER_AUTH_URL` accepts a comma-separated list of app origins, so custom domains and the Workers URL can be used simultaneously; sign-in stays on the domain you opened. Register each Google callback once. See [CLOUDFLARE.md](CLOUDFLARE.md#5-use-multiple-domains-at-the-same-time). Only the verified Google email matching `OWNER_EMAIL` can register or access the planner. Password login and account creation are disabled. No setup key is needed. The fresh database starts with no accounts, sessions or tasks.

## Images

Attach images or take a photo from the mobile editor. A compact thumbnail strip opens a full-screen viewer: pinch/scroll or double-click to zoom, drag to pan, Escape or tap the backdrop to close. Keyboard `+` / `-` zoom and `0` resets. Images are compressed before upload and stored privately in Cloudflare R2. See [CLOUDFLARE.md](CLOUDFLARE.md) for limits and Google Console URLs.

## Local development

Requires Node 22.13+ and pnpm 12.4.1. This is a single application: React/Vinext UI and native `app/api` route handlers, with no monorepo build layer. Development uses Node; production runs on Cloudflare Workers.

```sh
corepack enable
corepack prepare pnpm@12.4.1 --activate
pnpm install --frozen-lockfile
cp .env.example .dev.vars
# Set OWNER_EMAIL and generate a unique BETTER_AUTH_SECRET in .dev.vars.
pnpm db:local
pnpm dev
```

The local database lives in `.wrangler/`; `.dev.vars` is ignored. This development branch sets the D1 binding's `remote` option to `false`, so `pnpm dev` uses the local database. `pnpm db:local` applies migrations only to local storage. The deployment scripts still require an explicit remote migration and should only be used after the preview is finalized.

```sh
pnpm check
pnpm test
pnpm test:api  # Requires the local dev server
node tests/images.mjs # Private image API integration checks
pnpm test:ui:browser # Chromium; requires local dev server
pnpm test:todo:browser # Today positioning and clickable links
pnpm build
```

`wrangler.jsonc` configures Cloudflare. The build emits `dist/server/index.js`, `dist/server/wrangler.json`, and static assets. SQL migrations stay in `drizzle/` and are applied separately.

The API tests expect local `OWNER_EMAIL=owner@todo.test`, seed a signed local test session, and use temporary tasks in 2035, cleaning them up afterwards. They exercise authentication, validation, nested persistence, dates, revision conflicts, atomic tree moves, and deletion. The planner tests exercise request ordering and failure recovery. The calendar redesign is covered by state, day-drop, paste, migration, and API regression checks. `pnpm test:ui:browser` exercises the current calendar in Chromium: completion/reopening, separate subtask actions, mouse and touch reordering, cross-day subtree moves, deletion/Undo (including later edits), mobile selection removal, and responsive layout. It writes screenshots to `/tmp/todo-polish`. Install Chromium with `pnpm exec playwright install chromium` first. Older selection/offline browser suites contain selectors from the previous outline UI.

Schema changes belong in `db/schema.ts`. Run `pnpm db:generate` and inspect each new migration. Never rewrite migrations that have already been deployed.

## Deploy to Cloudflare

Follow [CLOUDFLARE.md](CLOUDFLARE.md) for a fresh database, secrets, account setup, deployment, and custom domains. No OpenAI hosting integration is required. R2 stores private task images; KV and queues are unnecessary.

An optional feature-detected WebMCP `list_week_tasks` tool reads the current week and Some day state. Browsers without WebMCP are unaffected. No native WebMCP validation context was available during this build.

## Brand

ToDo uses a near-black lowercase t on a lavender rounded square, matching the planner’s account button. Vector assets: [logo](public/todo.svg) and [favicon](public/favicon.svg). Run `pnpm icons` to regenerate all website, Apple, maskable and Chrome extension icons from the shared SVG. The planner keeps its working surface free of product branding.

### Typography

The font stack prefers locally installed SuisseIntl Regular/Bold and falls back to bundled Inter. SuisseIntl webfont files are not included; supply those assets to make its appearance consistent across devices. Mobile uses a compact month heading and the calendar button retains the current week number. The task dialog scrolls with its scrollbar hidden.

## Browser extension

See [extension/README.md](extension/README.md) to install or reload the ToDo toolbar panel after deployment. The panel uses the live app; no separate UI build is needed.

## Narrow screens and links

Up to 900px wide, the week is stacked and opens at today’s heading after tasks/fonts load. It positions once per visit to the current week, clearing the pinned translucent toolbar with a soft background blur, without moving the page on edits or scrolling other weeks. Desktop keeps the calendar grid.

HTTP(S) and `www.` links in task titles, subtasks and notes use a dotted underline. Ctrl-click (Cmd-click on Mac) opens a new tab; a regular click edits. Tab to a link and press Enter for keyboard access. Description/title editors show linked text when unfocused and plain editable text while typing.

The ToDo deployment configuration uses `todo`, `todo-images`, and the `todo.prajwal.sh` / `todo.prajwalreddy-dev.workers.dev` domains. **Cloudflare resources are not renamed by changing this file.** Follow [CLOUDFLARE.md](CLOUDFLARE.md) to provision the fresh database and configure secrets/domain/OAuth before deployment. The stable browser storage identity is retained to preserve pending edits on an existing origin.
