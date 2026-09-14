# Weeknote

A personal, dark weekly planner inspired by Tweek. The product name is used in the browser tab only. The working surface is one continuous weekly outline, with a shared **Some day** list below it.

Built with React, Tailwind CSS, Motion, Zustand, dnd-kit, Hono, Better Auth, Drizzle, Cloudflare Workers, and D1. Vinext provides the React build and routing integration. Sites currently manages the Worker, database, and public site hosting; app data remains owner-only.

## Use

- Type on a blank line and press Enter or move focus away to save. Ctrl+Enter (or Cmd+Enter) adds a line within the same task. Task titles in the drawer use the same behavior; notes use normal Enter for paragraphs.
- Click a task to open a centered dialog on desktop or a bottom drawer on mobile. Edit its title and notes, assign a date, add or delete subtasks, move it, or delete it.
- Drag the task text to reorder it. On touch screens, hold for a quarter second, then drag. Move horizontally while dragging to choose nesting depth. A single insertion line names the parent or shows “Main task.” Keyboard users can focus a task, press Space, use up/down to move and left/right to change depth, then press Space to drop; Escape cancels.
- The completion check is on the left. Completed tasks show the actual local completion day, such as **22 Tue**, in an accent date label on the right. Click to reopen.
- Assigned dates appear on the left. Assigning a date in another week moves the task and its descendants to that week. Moving an entire tree to a different week clears its old dates; an explicitly assigned date is kept on the root.
- **Some day** is shared across all weeks. Its tasks can be dragged into the selected week, and weekly tasks can be dragged into Some day.
- Titles save on Enter, blur, or drawer close. Notes save on blur or drawer close. Failed changes stay in memory with a Retry action. Keep the page open until changes save; this is not an offline-first app.

## Authentication

Email/password authentication is provided by Better Auth with database-backed sessions and rate limiting. Only `OWNER_EMAIL` may register or access the task API. Every task endpoint checks the session on the server. This is intentionally a single-owner application, not a multi-tenant service. Existing tasks remain in the same database.

The Sites URL is public; task access remains restricted to the owner’s Better Auth session. Initial account creation additionally requires the owner’s verified ChatGPT identity, preventing an anonymous visitor from claiming the owner email. On first use, choose **Create account**, use your owner email, and choose your password. Google OAuth and password-reset email delivery are not configured.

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

The local database lives in `.wrangler/`; `.dev.vars` is ignored. Sites runtime secrets and the existing database are unchanged.

```sh
pnpm check
pnpm test
pnpm test:api  # Requires the local dev server
pnpm build
```

The root `.openai/hosting.json` identifies the existing Site. The build writes the Worker, assets, and migrations directly to `dist/`.

The API tests expect local `OWNER_EMAIL=owner@weeknote.test`, create a test owner, and use temporary tasks in 2035, cleaning them up afterwards. They exercise authentication, validation, nested persistence, dates, revision conflicts, atomic tree moves, and deletion. The planner tests exercise request ordering and failure recovery. Browser QA was performed with a local Chromium on desktop and mobile viewports; screenshot artifacts are outside the source checkout.

Schema changes belong in `db/schema.ts`. Run `pnpm db:generate` and inspect each new migration. Never rewrite migrations that have already been deployed.

## Move to your Cloudflare account later

1. Export and import the existing D1 database, including the Better Auth tables, to preserve tasks and accounts. Provision the owner account on the private Site before migration.
2. Build with `pnpm build`. Copy `wrangler.cloudflare.example.jsonc` to `wrangler.cloudflare.jsonc` and replace its database ID with your D1 database ID.
3. Set `BETTER_AUTH_URL` to the new HTTPS origin and `OWNER_EMAIL` to the same owner email. Set the same `BETTER_AUTH_SECRET` with Wrangler secrets if preserving sessions, or use a new secret and sign in again.
4. Apply any unapplied migrations and deploy the Worker with that configuration. Use a separate local configuration for Sites; do not replace `.openai/hosting.json` or invent platform database IDs.

The app's runtime and SQL already target Cloudflare. No third-party backend or browser-only database is required. R2, KV, queues, and other services are unnecessary for the current text-only planner.

An optional feature-detected WebMCP `list_week_tasks` tool reads the current week and Some day state. Browsers without WebMCP are unaffected. No native WebMCP validation context was available during this build.
