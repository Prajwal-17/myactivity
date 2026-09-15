# Arc

A personal, dark weekly planner inspired by Tweek. The product name is used in the browser tab only. The working surface is one continuous weekly outline, with a shared **Some day** list below it.

Built with React, Tailwind CSS, Motion, Zustand, dnd-kit, Hono, Better Auth, Drizzle, Cloudflare Workers, and D1. Vinext provides the React build and routing integration. The app deploys directly to your own Cloudflare Worker and D1 database.

## Use

- Type on a blank line and press Enter or move focus away to save. Ctrl+Enter (or Cmd+Enter) adds a line within the same task. Task titles in the drawer use the same behavior; notes use normal Enter for paragraphs.
- Paste plain text into an empty task input or onto the planner to create tasks. Markdown bullets, numbered lists, nested indentation, and `- [x]` completion are preserved. Paste inside task details to add subtasks; title and note editing keep normal text paste. Imports accept up to 100 tasks, with 500 characters per title.
- Click a task to open a centered dialog on desktop or a bottom drawer on mobile. Edit its title and notes, assign a date, add or delete subtasks, move it, or delete it.
- Drag the task text to reorder it. On touch screens, hold for a quarter second, then drag. Move horizontally while dragging to choose nesting depth. A single insertion line names the parent or shows “Main task.” Keyboard users can focus a task, press Space, use up/down to move and left/right to change depth, then press Space to drop; Escape cancels.
- Subtasks in the dialog/drawer use the same draggable outline, including nested children. Moving an entire branch keeps its children attached; a drop at the shallowest level remains a child of the open task.
- The completion check is on the left. Completed tasks show the actual local completion day, such as **22 Tue**, in an accent date label on the right. Click to reopen.
- Assigned dates appear on the left. Assigning a date in another week moves the task and its descendants to that week. Moving an entire tree to a different week clears its old dates; an explicitly assigned date is kept on the root.
- **Some day** is shared across all weeks. Its tasks can be dragged into the selected week, and weekly tasks can be dragged into Some day.
- Titles save on Enter, blur, or drawer close. Notes save on blur or drawer close. Failed changes stay in memory with a Retry action. Keep the page open until changes save; this is not an offline-first app.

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

The API tests expect local `OWNER_EMAIL=owner@arc.test`, seed a signed local test session, and use temporary tasks in 2035, cleaning them up afterwards. They exercise authentication, validation, nested persistence, dates, revision conflicts, atomic tree moves, and deletion. The planner tests exercise request ordering and failure recovery. Browser QA was performed with a local Chromium on desktop and mobile viewports; screenshot artifacts are outside the source checkout.

Schema changes belong in `db/schema.ts`. Run `pnpm db:generate` and inspect each new migration. Never rewrite migrations that have already been deployed.

## Deploy to Cloudflare

Follow [CLOUDFLARE.md](CLOUDFLARE.md) for a fresh database, secrets, account setup, deployment, and custom domains. No OpenAI hosting integration is required. R2 stores private task images; KV and queues are unnecessary.

An optional feature-detected WebMCP `list_week_tasks` tool reads the current week and Some day state. Browsers without WebMCP are unaffected. No native WebMCP validation context was available during this build.

## Brand

Arc uses a simple open arc with a violet endpoint. Vector assets: [logo](public/arc.svg) and [favicon](public/favicon.svg). The planner keeps its working surface free of product branding.
