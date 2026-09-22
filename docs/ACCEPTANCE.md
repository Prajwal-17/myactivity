# Rebuild verification

Branch: `codex/ticktick-rebuild`. Verified on 23 September 2026 (Asia/Kolkata). The accepted specification is in [REBUILD-SPEC.md](REBUILD-SPEC.md). No hosted deployment or legacy-data migration was performed.

## Implemented and checked

- [x] Separate local D1 identity, fresh v2 migrations, versioned API/storage/cache names, verified-owner authentication guards. Live requests on the configured local origin reject unauthenticated sync and private-image access with `401`.
- [x] Today default; All, Today, Next 7 Days, Inbox, Calendar, Completed. List, Week and 3-day modes; four sorting options and date/list grouping.
- [x] List/section CRUD, organization moves, ordering/collapse, archive, list duplication including recurrence and attachment references. Unit tests cover section moves, archive visibility, list deletion, restore and sorting; browser tests cover creation and navigation.
- [x] Task CRUD, literal quick entry, explicit scheduling, completion/reopening, Won’t Do, duplication, bulk commands, deletion and revision-safe Undo.
- [x] True subtasks: one-level validation, promotion/reparenting, inherited organization, independent dates, atomic parent completion, independent-child completion semantics and unique date-view identities.
- [x] Tiptap document formatting and isolated checkboxes. Browser edits persist without adding task records; recurring documents reset checkboxes.
- [x] Scheduled/completion recurrence, intervals, selected weekdays, monthly dates/ordinals, end conditions, month ends, leap years and DST wall times. Tests verify stable occurrence identities, scoped edits, explicit exceptions, completed history, independent repeating subtasks and Undo of projected occurrences.
- [x] Calendar date-only lanes, hourly grid, quarter-hour drag scheduling and exact picker time. Browser tests move an unscheduled task onto a day, then onto the 09:15 slot.
- [x] Mouse, touch long-press and keyboard task dragging without handles. Touch tests verify ordinary scrolling and wait for scroll inertia to settle before dragging. Move/Schedule menu alternatives are available.
- [x] Durable IndexedDB operations and image blobs, interrupted-response retries, idempotent receipts, two-device conflict resolution, expired-session preservation and BroadcastChannel tab synchronization.
- [x] Production service worker: offline reload preserves a newly created task and attachment; cached image viewer works offline; reconnection drains task/image queues; activation removes an old v2 cache.
- [x] Private compressed image upload, thumbnail/viewer, attachment copying for subtasks and recurring templates, per-occurrence image removal/Undo. Image bytes remain in private R2; copies share immutable objects.
- [x] Folder organization removed from lists, domain commands, fresh D1 schema and browser fixtures. The left rail cloud control was removed; sync remains in Profile.
- [x] Dark UI refined across shared controls, navigation, quick entry, task detail, subtasks, scheduler and Profile. Today keeps its task-first layout; the week strip appears in Calendar.
- [x] Responsive browser walkthroughs at 360, 390, 768, 1024 and 1440 px. Screenshots cover tasks, selected details, calendars and long titles; additional captures cover empty, completed, menu, picker, repeat, session recovery and offline states. No page-level horizontal overflow or browser runtime errors.
- [x] Legacy planner, extension/WebMCP integration, old API/schema files, unused UI scaffold and unused dependencies removed. Development/test commands and fresh-database rollout instructions updated.

## Executed checks

- `pnpm check` — passed.
- `pnpm lint` — passed.
- `pnpm test` — core, API/storage and offline suites passed.
- `node tests/browser.mjs` — development browser walkthrough passed.
- `pnpm build` — passed, including the 24-asset offline shell. The bundler reports a non-failing large-chunk warning.
- `TODO_TEST_URL=http://localhost:8787 TODO_PWA=1 node tests/browser.mjs` — production browser and offline service-worker checks passed. Machine-readable output: [qa/browser-results.json](qa/browser-results.json).
- `git diff --check` — passed.

API tests execute the real mutation store against a SQLite adapter with the applied migration SQL and D1-style transactional batches. They inject a failed write and a compare-and-swap race to verify atomic rollback and receipt behavior. Browser tests intercept authentication/API requests with synthetic fixtures; they do not introduce an authentication bypass into the app. Live endpoint smoke checks separately verify rejection without a session.

## Deferred manual verification

- [ ] Live Google owner sign-in, authenticated D1/R2 round trip and post-authentication task-link reopening. The user explicitly requested leaving live owner sign-in for later. Synthetic tests cover the application behavior around this boundary.
- [ ] Actual phone software-keyboard, photo-picker and assistive-technology checks. The 390×540 screenshot approximates keyboard space; Chromium emulation does not open an OS keyboard.
- [ ] Full saved-reference comparison against TickTick across every requested state. TickTick was inspected read-only and interaction notes were recorded. Automatic approval review rejected saving authenticated reference screenshots because they could persist private task text; no such screenshots were saved. All screenshots in `qa` contain synthetic ToDo data.

The first two checks require the owner’s authenticated device/session. The last check requires explicit permission to save private reference screens. These are verification handoffs, not deployment authorization.

## Shadcn foundation update

All feature-level buttons, inputs, textareas, labels and dropdowns now compose shadcn/ui. Dialogs, action menus, navigation drawers, date picker, cards, status alerts, checkboxes, view toggles and toast host use the shared component layer. Restored only the components/dependencies needed for this foundation; lint now includes `components/ui`.

The browser suite also checks keyboard selection in the shadcn date picker and dropdown, and closing the navigation sheet with Browser Back at phone/tablet widths. Screenshots include `shadcn-select.png` and responsive `*-navigation-sheet.png` captures. Live owner sign-in remains deferred as previously requested.

After this conversion: `pnpm check`, `pnpm lint`, `pnpm test`, `pnpm build`, development browser QA, and the production PWA browser suite all passed. No raw button/input/select/textarea/label controls or direct Base UI imports remain in feature components; those implementations live in the shared shadcn layer.

## Calendar and navigation follow-up

The day agenda now shares a seven-day selector on desktop and mobile, including previous/next week, Today, selected-day styling and task dots. Week and 3-day grids remain available. Profile contains account details, preferences, synchronization and sign-out. Mobile navigation uses labeled Tasks, Calendar and Profile icons, with a separate floating add button at the right.

Trash navigation, restore menus and deleted-task views have been removed. Internal deletion markers remain for offline synchronization and revision-safe Undo; this change does not purge database history.

Browser coverage checks week navigation, returning to Today, Profile access, absence of Trash, floating-add focus, responsive agenda/profile screenshots and switching from agenda to grid scheduling.

## Mobile task drawer and overflow follow-up

Task details use a shadcn bottom Sheet on phones, with a backdrop, rounded top, independently scrolling contents and existing task actions. Escape, close buttons and Browser Back preserve task navigation. Desktop retains the side panel. The privacy and device-save labels were removed; save failures still appear.

The image picker’s visually hidden input retained full-width styling and extended beyond the details panel. It now uses display:none, triggered by the accessible Attach image button. Layout containment also keeps editor/calendar overflow inside their panels. Responsive browser assertions cover open details and long titles at 360, 390, 768, 1024, 1440 and 1920 px, plus drawer menu/Escape/reopening and nested scheduling.
