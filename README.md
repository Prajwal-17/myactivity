# ToDo

A personal, owner-only task application with a dark TickTick-inspired interface. Today opens first, with earlier unfinished tasks separated from today's work. The only application modes are List, Week, and 3-day.

React 19, TypeScript, Vinext, Tailwind, Motion, Zustand, dnd-kit, shadcn/ui (Base UI), Tiptap, rrule, Better Auth, Drizzle, Cloudflare Workers, D1, and private R2 storage.

## Local development

Use Node 22.13+ and the pnpm version declared in `package.json`.

```sh
pnpm install
cp .env.example .dev.vars
# Fill in your existing Google OAuth settings and owner email in .dev.vars.
pnpm db:local
pnpm dev --host 127.0.0.1 --port 3000
```

The rebuild uses the separate `todo-v2` local D1 identity and `drizzle-v2` migrations. It does not read, migrate, or reset the original planner database. Google OAuth must allow `http://localhost:3000/api/auth/callback/google`. The callback preserves `?task=…` links.

`BETTER_AUTH_URL` accepts explicit comma-separated origins. Keep local origins in local configuration. Only a verified Google identity matching `OWNER_EMAIL` may create a user/session or access application APIs. There is no development authentication bypass.

## UI foundation

Application controls and surfaces use the shared shadcn components in `components/ui`, configured with the existing `base-nova` preset in `components.json`. Compose Button, Input, Textarea, Field, Select, Checkbox, Card, Alert, Dialog, DropdownMenu, Sheet, Calendar, ToggleGroup, Collapsible, Empty and Sonner for new UI. Do not introduce native select menus or raw application buttons/inputs in feature components.

`SelectField` composes shadcn Select for controlled single-value fields; `Form` provides the semantic form boundary around shadcn Fields. Date-only strings are converted to local calendar dates at the picker boundary, without UTC shifting. `components/todo/primitives.tsx` adds the app's Browser Back handling to shadcn Dialog and Sheet. The hourly scheduling grid and Tiptap document remain specialized feature layouts.

## Task behavior

- All, Today, Next 7 Days, Inbox, Calendar, Completed; lists and sections; manual/date/title/creation sorting; date/list grouping.
- Enter creates a literal title. Scheduling is explicit. Optional time always requires a date, with an IANA timezone.
- Descriptions use Tiptap JSON. Their checkboxes are document content and never affect task counts or completion.
- True subtasks support one level. Parent completion completes open children atomically. Reopening a parent preserves child states. Parent date changes preserve explicit child dates.
- Move/Schedule menus complement drag and drop. Task rows have no handles. Desktop Ctrl/Command-click selects multiple tasks. Space/arrow keys/Space operate keyboard dragging. Touch dragging activates after a 280 ms hold with movement tolerance.
- Toasts offer Undo; Ctrl/Command-Z outside an editor undoes the latest local action. Revision checks prevent Undo from overwriting a subsequent change.
- Repeat rules support intervals, selected weekdays, monthly dates/ordinals, end dates/counts, and scheduled/completion bases. Scheduled instances use stable series/date identities; explicit exceptions and completed history survive scoped edits. Invalid monthly dates are skipped instead of overflowing.
- Calendar tasks are compact start markers, without durations or resize handles. Calendar opens a day agenda with a seven-day selector on mobile and desktop; Week and 3-day grids remain available. Week scrolls horizontally within the calendar.

## Persistence and synchronization

`lib/core` is the shared domain layer used by the API and optimistic client. D1 stores versioned entity documents with indexed task scheduling/organization fields. A request-scoped D1 batch reads a consistent snapshot. Writes use a compare-and-swap guard with a SQL CHECK constraint: a failed revision guard throws and rolls back the entire batch, including children and the mutation receipt. Mutation IDs are bound to a SHA-256 request digest.

The authenticated contract lives under `/api/v2`:

- `GET /api/v2/sync`: versioned full snapshot, including tombstones.
- `POST /api/v2/mutations`: typed task, organization, bulk, schedule, recurrence, preference and Undo commands with expected revisions and a unique mutation ID.
- `PUT /api/v2/images/:id`: bounded, validated JPEG/PNG/WebP bytes for synchronized metadata.
- `GET /api/v2/images/:id`: authenticated image streaming. R2 keys use the `v2/` prefix; there is no public bucket URL. Duplicated tasks and recurrence templates share immutable image objects with independent metadata.

IndexedDB `todo-v2` holds the server snapshot, durable operation outbox and image blobs. Image metadata, binary data and upload jobs are committed together before the UI displays the attachment. Synchronization runs after edits, reconnect, focus and active periodic refresh. BroadcastChannel shares changes between tabs; Web Locks serialize synchronization. Conflicts preserve the local queue and offer Keep local / Use server. Expired sessions retain edits and expose sign-in recovery.

The production build creates a versioned offline shell. Old API paths are removed, and the new API validates version 2, so obsolete clients cannot replay planner mutations. Images already downloaded to IndexedDB remain usable offline. Signing out requires queued changes to finish and then clears local data.

## Verification

```sh
pnpm check
pnpm lint
pnpm test
pnpm build
# With the dev server running:
pnpm test:browser
# For a real service-worker/offline-shell run:
pnpm start --port 8787
TODO_TEST_URL=http://localhost:8787 TODO_PWA=1 pnpm test:browser
```

Install the matching browser once with `pnpm exec playwright install chromium`. Browser tests use synthetic identities and task fixtures through network interception; the shipped application does not bypass authentication. Screenshots and the verification record are in `docs/qa` and `docs/ACCEPTANCE.md`.

Bindings are generated with `pnpm exec wrangler types db/bindings.d.ts --include-runtime false --strict-vars false`. `pnpm db:generate` writes proposed schema SQL to `drizzle-v2/generated` for review; migrations actually applied by Wrangler are the reviewed SQL files directly inside `drizzle-v2`.

## Later hosted rollout

No hosted rollout is part of this working branch. Keep the old branch, Worker and D1 database until verification is complete.

1. Provision a **new** D1 database and replace the local placeholder database ID in `wrangler.jsonc`. Never point the new migrations at the original planner database.
2. Use the new Worker name, explicitly configure its production origins and existing Google OAuth redirect, and set its authentication secrets. The private image bucket can be retained because new objects use a separate `v2/` prefix.
3. Apply `drizzle-v2` to the new database, build, and deploy the matched frontend/backend together. Verify owner sign-in, private image access, offline recovery and two-device conflicts on the new origin before moving the production domain.

The exact product specification is preserved in `docs/REBUILD-SPEC.md`; reference observations are in `docs/reference/NOTES.md`.
