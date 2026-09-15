# Arc

A personal, dark weekly planner inspired by Tweek. The product name is used in the browser tab only. The working surface is a ruled weekly calendar: Monday–Friday columns, a stacked weekend, and a shared **Someday** list. Days stack vertically on mobile.

Built with React, Tailwind CSS, Motion, Zustand, dnd-kit, Hono, Better Auth, Drizzle, Cloudflare Workers, and D1. Vinext provides the React build and routing integration. The app deploys directly to your own Cloudflare Worker and D1 database.

## Use

- Type on a blank line and press Enter or move focus away to save. Ctrl/Cmd+Enter adds a line within a task.
- Paste a task, list, or Markdown into a blank task input. Every nonempty line becomes a peer task; indentation never creates nesting. Bullets, headings, and checked Markdown items are understood. Paste on the calendar background goes to Someday.
- Click a task to open its compact editor. Edit the title and notes, attach images, select a date, or manage subtasks. Notes and image icons appear next to the task on the calendar.
- Subtasks have exactly one level and appear only in the editor. A circular progress indicator on the parent shows completed and remaining subtasks.
- Drag tasks to reorder or move between days and Someday. Subtasks stay attached and inherit scheduling. Drag subtasks to reorder within the editor. Keyboard users press Space, use arrow keys, then Space to drop or Escape to cancel.
- Completion controls sit on the right. Completed titles are struck through; the control's tooltip records the completion date. Click the control to reopen. Use the account menu to hide completed tasks.
- Changes save to browser storage and sync automatically. Explicit Retry resolves paused conflicts; sign-in and existing offline/image support are retained.

### Calendar migration

Migration `0004_weekly_canvas.sql` preserves all tasks, notes, completion history, and image links. It moves existing tasks to Someday and flattens deeper descendants under their original root. Database triggers and API checks enforce one level for subsequent writes. Apply this migration once before deploying the new interface.

## Authentication

Google OAuth is provided by Better Auth. `BETTER_AUTH_URL` accepts a comma-separated list of app origins, so custom domains and the Workers URL can be used simultaneously; sign-in stays on the domain you opened. Register each Google callback once. See [CLOUDFLARE.md](CLOUDFLARE.md#5-use-multiple-domains-at-the-same-time). Only the verified Google email matching `OWNER_EMAIL` can register or access the planner. Password login and account creation are disabled. No setup key is needed. Existing password credentials and sessions are removed by the new migration; tasks are preserved.

## Images

Attach images or take a photo from the mobile editor. A compact thumbnail strip opens a full-screen viewer: pinch/scroll or double-click to zoom, drag to pan, Escape or tap the backdrop to close. Keyboard `+` / `-` zoom and `0` resets. Images are compressed before upload and stored privately in Cloudflare R2. See [CLOUDFLARE.md](CLOUDFLARE.md) for limits and Google Console URLs.

## Local development

Requires Node 22.13+ and pnpm 12.4.1. This is a single application: React/Vinext UI and Hono API, with no monorepo build layer. Development uses Node; production runs on Cloudflare Workers.

```sh
corepack enable
corepack prepare pnpm@12.4.1 --activate
pnpm install --frozen-lockfile
cp .env.example .dev.vars
# Set OWNER_EMAIL and generate a unique BETTER_AUTH_SECRET in .dev.vars.
pnpm db:local
pnpm dev
```

The local database lives in `.wrangler/`; `.dev.vars` is ignored. Local development never connects to your remote D1 database.

```sh
pnpm check
pnpm test
pnpm test:api  # Requires the local dev server
node tests/images.mjs # Private image API integration checks
pnpm build
```

`wrangler.jsonc` configures Cloudflare. The build emits `dist/server/index.js`, `dist/server/wrangler.json`, and static assets. SQL migrations stay in `drizzle/` and are applied separately.

The API tests expect local `OWNER_EMAIL=owner@arc.test`, seed a signed local test session, and use temporary tasks in 2035, cleaning them up afterwards. They exercise authentication, validation, nested persistence, dates, revision conflicts, atomic tree moves, and deletion. The planner tests exercise request ordering and failure recovery. The calendar redesign is covered by state, day-drop, paste, migration, and API regression checks. Earlier browser suites target the previous outline UI and are retained as historical coverage; they have not validated this redesign.

Schema changes belong in `db/schema.ts`. Run `pnpm db:generate` and inspect each new migration. Never rewrite migrations that have already been deployed.

## Deploy to Cloudflare

Follow [CLOUDFLARE.md](CLOUDFLARE.md) for a fresh database, secrets, account setup, deployment, and custom domains. No OpenAI hosting integration is required. R2 stores private task images; KV and queues are unnecessary.

An optional feature-detected WebMCP `list_week_tasks` tool reads the current week and Some day state. Browsers without WebMCP are unaffected. No native WebMCP validation context was available during this build.

## Brand

Arc uses a simple open arc with a violet endpoint. Vector assets: [logo](public/arc.svg) and [favicon](public/favicon.svg). The planner keeps its working surface free of product branding.
