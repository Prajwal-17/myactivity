# Calendar Board

> A semi-canvas calendar: select dates or weeks, write a planning box, then move or resize it.

## Quick decision

- **Best for:** thinking spatially and changing rough plans directly on the calendar.
- **Main interaction:** drag across dates or whole weeks, type a high-level plan into the selected range, then move or resize its box as intentions change.
- **Week:** a few outcomes without specific days, plus day and date-range boxes on the calendar.
- **Review:** an original-plan column beside actual accomplishments, followed by three short reflection fields.
- **Tradeoff:** the closest fit to the user's semi-canvas idea; range selection, wrapped boxes, resizing, and historical moves need careful implementation.
- **Alternative:** Calendar Journal uses a week spread, writing, and accomplishment entries instead of completing work cards.

This document is an implementation handoff, not an implementation. Build this option independently of Calendar Journal.

## Scope and repository baseline

Repository: `Prajwal-17/todo`. Base: `master` at `fcb844b4a269f655eb2588d41e324b998c61acd5`.
Plan branch: `calendar-board`. Worktree: `/workspace/work/calendar-board`.

The current app uses React/TypeScript, Vinext App Router conventions, Cloudflare Workers/D1, Drizzle, Better Auth, TanStack Query, Zustand, and an optimistic task write queue. It already has a selected-week task view and Markdown weekly notes. It has no full monthly calendar, structured weekly outcomes, curiosity resources, or immutable planning history.

Reuse:

- Date-only keys, Monday-start weeks, and `Asia/Kolkata` from `src/lib/dates.ts`.
- Authentication and request checks from `src/app/api/_lib/api.ts`, plus `AccountBoundary`.
- Owned Radix UI primitives, Geist, Phosphor icons, neutral surfaces, lime selection, and green completion tokens in `DESIGN.md` and `src/app/globals.css`.
- `@dnd-kit/core` and `@dnd-kit/sortable`; no canvas engine is needed.

Planning cards are their own small resource. Existing tasks, Someday, projects, timed scheduling, attachments, and the browser extension continue to work. The new calendar's dates represent intentions. Do not make these cards overdue or create tasks automatically.

## UI: a bounded calendar canvas

Use ordinary accessible DOM boxes snapped to dates, date ranges, or whole weeks. The user shapes a high-level plan by selecting calendar space and writing directly into a box. Keep the full month and clear week boundaries visible; placement has meaning because it refers to dates, not arbitrary screen coordinates.

### Select, write, move

1. **Select dates:** press on empty day space and drag to an end date. Highlight the inclusive contiguous range and show a label such as **Oct 6–8**. A click selects one day; a backward drag normalizes the range.
2. **Select weeks:** use a small selection handle beside a week row. Click it for one whole week or drag across handles for multiple contiguous weeks. Show **Week of Oct 5** or **Weeks of Oct 5 and 12**, without assigning work to individual days. The week label itself still opens that week.
3. **Write:** releasing the selection opens a compact inline composer anchored to its start, with one title field and optional notes. Date selection defaults to a work plan; week selection defaults to a high-level outcome. An optional **Create as outcome/work** action changes the meaning without requiring a setup form. Enter saves; Escape cancels the unsaved selection.
4. **Move:** drag a saved box by its handle to another date or week. The preview shows the whole new range. Preserve its duration and whether it represents dates or whole weeks; dropping on a different type of anchor requires an explicit **Keep in week** or **Choose dates** action. Moving never changes an outcome into a work item.
5. **Resize:** use start/end handles to extend or shorten the intended range. Date ranges snap to days; week ranges snap to complete Monday–Sunday weeks. Clamp at one day or one week. A resize changes the intention, never an actual completion date.

Selection is a temporary gesture, not a stored drawing. Persist semantic ranges only after saving the title. Support one contiguous selection and one active box at a time; no lasso, pen, zoom, arbitrary coordinates, or multi-box editing is needed. Click/tap **Add plan** with a start/end picker offers the same capability without dragging.

### Month

```text
October 2026        <  Today  >        Month | Week | Review
Monthly focus: Make the first demo useful                       Edit

        Mon        Tue        Wed        Thu        Fri       Sat Sun
W41 ▯   5          6          7          8          9          10  11
        [Sketch]   [------- Explore sync -------]   [✓ Demo]
        [Review]                         [Draft]   +2 more
        -----------------------------------------------------------
W42 ▯   12         13         14         15         16         17  18
        [--------- Polish the demo --------]      [Share]

Selected: Oct 6–8                          [Explore sync        ] Add

Curiosity                                               + Question
```

- The month occupies the main surface. A single line of monthly focus sits above it; allow wrapping to two lines.
- Use a Monday-first grid with adjacent-month dates visible but subdued. Week labels open that full seven-day week, including dates outside this month; separate week handles select whole weeks.
- A one-day box sits in its day; a date-range box spans date columns. A range crossing a row boundary renders linked continuation segments of the same item, with its full range available on focus/open. Whole-week boxes occupy a quiet week band rather than pretending to be daily tasks; distinguish outcome/work with a small label or icon.
- Pack overlapping boxes into deterministic vertical lanes, showing up to three lanes per row before `+N more` opens its detail panel. Count distinct items, not continuation segments. Opening a box reveals its full title, optional note, and range.
- Selecting empty calendar space opens one title field as described above. No project, time, priority, or deadline is required.
- Boxes move and resize through visible handles or the **Move / Edit range** picker. Selected ranges and drop targets show a quiet lime outline and announce their full dates. Existing boxes and interactive controls never start a new empty-space selection.
- Planned cards have an outlined marker. Completed cards have a green check and a small **Done** label; dropped and moved cards appear in review, not as active plans.
- A compact **Plan / Done** filter changes display only. In **Done**, accomplishments appear as one-day entries on the actual completion date, even when their plan spanned weeks. **Plan** shows the current intended range with completion styling. Done mode does not allow moving or resizing actual records as if they were intentions.
- Keep the toolbar small: month navigation, return to today, Month/Week/Review, and a **Select dates** alternative where needed for touch/keyboard selection.

### Week

```text
Oct 5–11                               Month | Week | Review
Outcomes this week                         + Outcome
[Show a useful demo] [Understand sync] [Explore local models]

Mon 5     Tue 6     Wed 7     Thu 8     Fri 9     Sat 10   Sun 11
[Sketch]  [------ Explore sync ------]   [✓ Demo]
                              [Draft]
 +         +          +          +         +        +        +

Browse curiosity                          Review this week
```

- Default to roughly three outcomes through copy and spacing, with no arbitrary hard limit or score.
- Outcomes can stay on the shelf all week, or span selected whole weeks. They need neither specific work days nor child cards. An optional date range on an outcome is an intention to work during that span, not a deadline.
- The shelf shows week-anchored intentions, with outcomes first and any week-anchored work labeled as such. Date-anchored outcomes stay on the calendar; a shelf summary may link to them, but must not render another editable copy.
- Optionally attach a dated or ranged work box to an outcome using **Supports outcome**. The outcome expresses the desired result; a work box expresses a possible work session or stretch of work. Keep their meanings visible even when their ranges match.
- Finishing a work card does not automatically achieve its outcome. The user explicitly marks an outcome achieved.
- Week handles create a high-level outcome quickly; empty-space selection creates day/range plans. Use **Move / Edit range** on an outcome to choose dates or whole weeks explicitly. Its kind never changes because it was dragged.
- Browse curiosity in a quiet drawer. **Explore this week** creates an undated outcome with a reference to the original question; scheduling a work card is optional.

### Review

```text
Week of Oct 5                         Week | Month     Save review
Originally planned                    Actually accomplished
Demo · Fri                            ✓ Demo · Sat
Read about sync · Tue                  ✓ Fixed a production issue · Wed
Explore local models · undated         [Added outside the plan]

Still open: Explore local models      Move to week… | Drop

What progressed?       [short reflection]
What did not?          [short reflection]
What will I change?    [short reflection]
```

- Original title and original intended day/range/weeks remain visible even after edits, moves, or resizing. A detail line shows the latest intent when it differs.
- Label work added later in the period; label accomplishments with no matching plan **Outside the plan**.
- **Add accomplishment** records short text and the actual date, without requiring a preceding plan.
- Put outcome results in their own short section above work accomplishments. Do not count an achieved outcome and its supporting work as two copies of the same work.
- An unfinished item whose intended span has ended offers **Move** or **Drop**, with no automatic carryover. **Save draft** allows unresolved decisions; **Save review** requires those decisions. A multiweek box still inside its intended span is labeled **Continues through …** and needs no forced reschedule/drop at each week boundary.
- Allow a brief note for an outcome that progressed without being achieved. It remains open until the user moves or drops it.
- Monthly review shows the original monthly focus, original intentions, actual work by completion date, weekly review links, and the same three prompts. It is a rollup with its own reflection, not a second set of weekly carryover actions.
- Navigate backward or select a month/week to revisit saved reviews. Saved reviews open as a stable reading view; **Edit review** is explicit.

### Curiosity

- A separate `/curiosity` page: one input, a quiet list of questions, optional short notes, and **Explore this week** / **Archive** actions.
- Keep active and archived views simple; no tags, ranking, backlog score, or due dates.
- Exploring creates a planning reference and leaves the original question intact. Show the latest explored week unobtrusively and allow deliberate exploration again.
- Do not populate calendar cells from curiosity automatically.

## Interaction and visual quality

- Desktop month width can grow to about 1280px; the current task workspace's 840px constraint should not squeeze this grid. Use CSS grid lanes and continuation segments; never persist pixel positions or viewport widths.
- Use quiet dividers, 8–12px card radii, a clear date hierarchy, and generous empty space. Avoid sticky-note textures and decorative colors. Use existing semantic tokens in both themes.
- At 760px and below, retain the complete seven-column month with small date cells and brief labels; show full entries below the selected day. The month must fit without horizontal page overflow.
- Mobile week keeps seven selectable dates above one selected-day stack, with the outcome shelf above it. List each overlapping range once in that day stack with its full span. Show the same information as desktop without requiring seven cramped columns.
- Mobile edits use the existing drawer patterns. **Select dates** enters a temporary mode: tap the start and end, inspect the highlighted range, then add the plan. Tap week handles to select whole weeks. Move and resize use the range picker by default; optional handle dragging must preserve ordinary scrolling.
- Provide keyboard add/edit/move/resize/complete, visible focus, named date targets, and announcements for selected ranges. A focused date uses Shift+Arrow to extend selection and Enter to open its composer; Escape cancels. The range picker supports all actions without dragging. Do not reuse calendar arrow shortcuts while the cursor is inside a text field.
- Distinguish selection from box dragging with separate hit areas and a small activation threshold. Cancel pointer gestures on Escape/pointer cancellation, and scroll the page only near its edge during an active drag. Empty-space selection does not auto-switch months; the range picker can select dates outside the visible grid.
- A completed card's **Undo completion** restores its intention. It does not silently change a saved review; mark that review as having newer changes.
- Show loading, empty, pending-save, retry, and invalid-date states. A failed move restores only that move; a failed text save keeps the draft.

## Behavior and history rules

1. **Original intent means first saved intent.** Capture title, anchor kind, inclusive start/end, and creation time. A new item created midweek has its own original intent; never claim it was planned on Monday. Later edits, moves, or resizes change only current intent.
2. Anchors are either **dates** (one day or a continuous date range) or **weeks** (one or more complete Monday–Sunday weeks). Whole-week outcomes have no specific scheduled day even though their bounds use date keys internally. Both outcome and work kinds may use either anchor; the kind describes meaning, not geometry.
3. Each instance has an immutable `originWeekStart`, derived from the start of its first saved range, or the first recorded actual date for an unplanned accomplishment. Extending its end into later weeks does not create extra items. Weekly planning reads items overlapping that week, not just instances starting there.
4. If a move or start-handle resize shifts the range's start into a different week, close the source as `rescheduled` and create a linked successor with the chosen entire range. A change with the start remaining in the same week updates current range only. Preserve lineage and source/target references; only the successor is active.
5. Repeated moves retain the chain. Repeating a move/resize request cannot create another successor. Rendering across multiple rows/weeks is several segments of one item, never several persisted tasks.
6. Completion has an independent `completedOn` date plus a timestamp. Default the date to today in India time and allow correction for past work. Completing a multiday/multiweek box creates one actual result on that date; never infer daily work or attendance from its span.
7. An unplanned accomplishment is a completed work instance with `wasPlanned=false`, null original/current plan ranges, and an actual completion date. It can optionally support an outcome.
8. Task completions can be included using an explicit **Include completed tasks** picker in review. Copy their title/date into a planning accomplishment; retain an optional task reference and a stable source key to prevent duplicate imports. Reopening, archiving, renaming, or deleting a task must not erase a saved accomplishment or review.
9. Drop retains the historical instance with a dropped disposition. Before a review, offer Undo; after a saved review, reopening an intention requires an explicit action and leaves the snapshot unchanged.
10. Outcomes and supporting work resolve independently. Moving an outcome previews its open supporting boxes; the user chooses which to shift by the same date/week offset. Completed work remains in history, and unselected work can remain without the old outcome link.
11. A weekly review includes items whose original/current ranges overlap that week, source items originating there, and actuals completed there. A range spanning future weeks stays **Continues** until its intended end. When the range ends unfinished, explicitly move or drop it; no automatic weekly duplication or carryover occurs.
12. Monthly reviews include original/current ranges overlapping the month, with **Started earlier** or **Continues next month** labels where appropriate. Deduplicate by item ID, show lineage links for deliberate successors, and include actuals by `completedOn`. Whole-week anchors display week labels rather than invented daily assignments. No productivity totals are needed.
13. A same-week move crossing a month boundary remains visible against its original span as **Moved to …**. An explicit future intention or a still-running range does not require another carry/drop decision solely because a month closed.
14. Save review snapshots on the server from persisted resources. Store original/current ranges, actuals, dispositions, relevant focus/outcome text, and reflections. Subsequent edits expose **New changes since review**; refreshing and saving a new revision is deliberate. Never recompute an old saved review solely from today's mutable task list.

## Data and API design

Add an additive Drizzle/D1 migration. Do not modify old migrations or reset existing data.

| Resource              | Minimum fields                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `planning_items`      | `id`, `userId`, `lineageId`, immutable `originWeekStart`, `kind: outcome/work`, `title`, `notes`, `originalTitle`, `originalAnchorKind`, `originalStart`, `originalEnd`, `intendedAnchorKind: dates/weeks`, `intendedStart`, `intendedEnd`, `wasPlanned`, optional `parentOutcomeId`, `position`, `disposition: open/done/rescheduled/dropped`, `completedOn`, `completedAt`, optional `carriedFromId`/`carriedToId`, `sourceCuriosityId`, `sourceTaskId`, stable `sourceKey`, `revision`, timestamps |
| `planning_months`     | Composite owner/month key, current `focus`, immutable `originalFocus` from first nonempty save, timestamps                                                                                                                                                                                                                                                                                                                                                                                            |
| `planning_reviews`    | Owner, `periodType: week/month`, `periodStart`, `status: draft/closed`, `revision`, validated `snapshotJson`, three reflection fields, `savedAt`; unique owner/period/revision                                                                                                                                                                                                                                                                                                                        |
| `curiosity_items`     | Owner, ID, question, optional note, position, archived timestamp, created/updated timestamps                                                                                                                                                                                                                                                                                                                                                                                                          |
| `planning_operations` | Owner, client operation ID, action kind, result resource IDs, created timestamp; unique owner/operation ID for atomic retry deduplication                                                                                                                                                                                                                                                                                                                                                             |

Use date-only keys for range bounds and actual days; UTC ISO timestamps for audit/save times. Validate real dates, inclusive `start <= end`, complete-week bounds for week anchors, and matching reference owners. Planned items require their anchor kinds and both range bounds; unplanned accomplishments have null plan anchors/bounds. Do not restrict a range to its origin week. A completion can happen outside its intended range and must appear in the actual period as well as the source plan's review.

Index owner/origin-week/position, owner/original-start, owner/intended-start, owner/completed-on, owner/period, and owner/curiosity-position. Query visible plans with `intendedStart <= windowEnd AND intendedEnd >= windowStart`, and review originals using the equivalent original-range predicate. This includes boxes that start outside the visible month. Make non-null source keys unique per owner. Optional task/curiosity foreign keys may become null on deletion; copied text, history, and source keys remain.

Proposed API under `/api/planning`:

| Endpoint                                       | Contract                                                                                                                                                          |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /month?month=YYYY-MM`                     | Focus, plans intersecting the full visible grid, weekly outcome summaries, saved review metadata; review reads include original-range and completion-date history |
| `GET /weeks/:weekStart`                        | Outcomes and work intersecting this week, source history, optional legacy notes, review metadata                                                                  |
| `POST /items`, `PATCH /items/:id`              | Create with title/kind/anchor/start/end, or sparse title/note/order patches; server owns original fields                                                          |
| `POST /items/:id/move`                         | Target anchor/start/end, action `move/resize/change-anchor`, expected revision, operation ID; guarded in-place edit or atomic source-plus-successor write         |
| `POST /items/:id/resolve`                      | Done with actual date, drop, or explicit reopen; expected revision                                                                                                |
| `POST /accomplishments`                        | Record outside-plan work or selected task completion; source-key deduplication                                                                                    |
| `PATCH /months/:month`                         | Current monthly focus; preserve first nonempty original focus                                                                                                     |
| `GET /reviews?type=…&start=…`, `POST /reviews` | Read revisions, save draft or close/revise a server-built snapshot                                                                                                |
| `GET/POST /curiosity`, `PATCH /curiosity/:id`  | Capture/edit/archive; owner scoped                                                                                                                                |
| `POST /curiosity/:id/explore`                  | Create an undated outcome in an explicitly chosen week; idempotent per operation                                                                                  |

All handlers use `route` and `identity`. Do not accept client-supplied ownership or original-plan fields. Include same-owner checks for every relationship. Reject stale mutations with 409 and show reload/retry; use expected revisions for range changes and review saves so concurrent tabs cannot overwrite decisions. Persist client operation IDs under a unique owner/operation key so retries can return the existing result. Moves must preserve duration; resizes may change duration; anchor changes must be explicit and never alter the item's kind. Cross-week-start changes use a single D1 batch transaction with conditional successor insertion and guarded source updates: if the expected revision does not match, neither half may be written. A zero-row update alone is not a transaction failure; explicitly enforce the invariant and test competing requests.

## Code placement and integration

- Add thin routes `src/app/(workspace)/calendar/page.tsx` and `curiosity/page.tsx`.
- Calendar URLs: `/calendar?month=2026-10`, `/calendar?week=2026-10-05&view=week`, and `/calendar?period=week&start=2026-10-05&view=review`. Validate inputs and use browser back/forward; `/calendar` defaults to the current month.
- Build `src/features/planning/` with `CalendarBoardPage`, `MonthGrid`, `WeekShelf`, `WeekBoard`, `PlanBox`, `RangeComposer`, `RangePicker`, `ReviewPanel`, `planning-api`, `planning-queries`, and date/rollup helpers. Put curiosity behavior in `src/features/curiosity/`.
- Add a feature-owned selection state machine (`idle/selecting/composing`) and box interaction state (`idle/moving/resizing`). Keep them mutually exclusive and out of persisted data. Pure helpers normalize ranges, shift them by date/week offsets, clip them to rows, and assign stable overlap lanes. Each rendered segment opens the same semantic item; one visible segment per item owns the keyboard editing controls, including when its start lies outside the current grid. The range picker edits endpoints that are not visible.
- Keep feature-owned planning state and write handling separate from the task-specific `WorkspaceSync`, whose changes contain only tasks and projects. Use TanStack Query for bounded server reads, local editor drafts, and ordered optimistic mutations per item. Writes to unrelated items remain usable; retain failed drafts and explicit Retry.
- Add a planning pending-write registry so `SyncStatus`, account sign-out, and navigation-away checks include planning saves. Clear owner-scoped query caches, pending writes, and editor drafts on account changes; never expose another account's cached plan.
- Use `AccountBoundary` and a shared navigation shell. Extract only the shell pieces needed from `Workspace`; do not wrap the planning grid in task-specific drag or editor state.
- Extend `View`, route helpers, desktop navigation, mobile navigation, and route tests so `/calendar` and `/curiosity` cannot fall through to `upcoming`. Add Calendar prominently before Week on desktop; mobile Calendar is a primary tab, with Curiosity reachable from the Calendar header. Keep existing task destinations reachable.
- Keep `/` redirecting to `/week` for this first feature build; the dedicated Calendar tab opens the new workspace. Changing the whole app's default landing route can be decided after trying the alternatives.
- Keep `weekly_notes` and its API intact. Show existing plan/review text in an optional **Earlier notes** section for that week. Do not parse Markdown into cards or claim to reconstruct historical plans from current task dates.
- Update `PRODUCT.md` to remove the old “no monthly calendar” constraint for this feature. Update README/DESIGN with actual behavior after implementation, not before.

## Implementation sequence

1. **Domain and history:** define range/anchor types, date normalization/shift/overlap/lane helpers, state transitions, additive schema/migration, repository methods, and APIs. Prove original ranges, cross-week successors, actual-date inclusion, and user isolation before UI wiring.
2. **Month vertical slice:** shared shell/nav, focus, full grid, date/week range selection, inline creation, spanning boxes/continuations, overflow/day panel, range-picker edits, and load/save/retry. A real saved ranged box must survive reload here.
3. **Week and direct manipulation:** outcomes without specific days, optional supporting work, multiweek ranges, move/resize handles and previews, keyboard/touch alternatives, completion date, Undo, and cross-week-start changes.
4. **Reviews:** original/current/actual comparison, outside-plan accomplishments, selected task imports, explicit unfinished decisions, server snapshots/revisions, weekly history, and monthly rollup.
5. **Curiosity:** capture/edit/archive, drawer during planning, explicit exploration into a week, source linkage, and repeat exploration behavior.
6. **Polish and regression:** finish narrow/mobile layouts and both themes; verify keyboard/touch behavior, retry isolation, pending-save integration, existing task routes, and update product documentation.

The first implementation PR should deliver all six steps. Do not stop with a static mockup, localStorage-only prototype, or month grid that omits reviews and curiosity.

## Acceptance and verification

Use isolated API fixtures for browser checks, following `tests/week.browser.ts`, and the in-memory D1 harness pattern from `tests/resources.test.ts`. Update that harness's explicit migration list when adding the migration.

- Select one day, a backward-dragged three-day range, one whole week, and several whole weeks. Add each with only a title, save/reload, and verify inclusive endpoints and a single persisted box per plan. An outcome anchored to weeks never requires a specific day.
- Cancel selection/composition with Escape and pointer cancellation; no empty plan is persisted. Starting on a box edits/moves it rather than selecting a new range.
- Move a range while preserving duration; resize both ends with day/week snapping. Original title/range remains visible, only one successor exists when its start crosses weeks, and source reviews retain the change.
- Render a box that starts before the visible month, crosses a week-row boundary, and ends next month. Segments refer to one ID; overlapping lanes, continuation labels, and overflow remain usable.
- Finish Friday's planned work on Saturday. Plan mode shows the Friday intention, Done mode shows Saturday, and review shows both accurately.
- Record unexpected work and deliberately include a completed existing task. Repeating the import creates no duplicate; deleting the task preserves the saved actual.
- For an unfinished outcome whose span ended, save a draft with no decision; closing the review requires Move or Drop. A multiweek box still within its span remains **Continues** without duplication or forced rescheduling. No date change or rollover runs automatically.
- Save week/month reviews, then edit an item, archive its project, or correct an actual date. Saved revisions remain stable; explicit refresh produces a new revision.
- Complete work from an old week in a new month; the new month's actuals include it and the old week's original plan stays intact. Check a Monday-start week crossing Dec/Jan and leap-day validation.
- Curiosity remains off-calendar until Explore. Capture, archive, explore, and repeat exploration are accessible without a task backlog.
- At 1440px, 768px, and 390px, select dates/weeks, inspect spanning-box overflow, edit a long title, and navigate/review without clipped actions. Verify pointer gestures, keyboard Shift+Arrow and range-picker alternatives, touch start/end selection, light/dark, and reduced motion.
- Inject load failure, text-save failure, stale revision, and move/resize retry. Drafts remain available, rollback is local to the failed action, concurrent resizes cannot fork successors, and independent saves still succeed.
- Verify signed-out routes and cross-owner reads/writes/references are rejected; switch accounts and confirm no previous planning data remains.

Run `pnpm check`, `pnpm lint`, `pnpm test`, and `pnpm build` after implementation. Add a focused planning browser command and run it alongside `pnpm test:week` against the local server with intercepted fixtures. Inspect screenshots as well as assertions. Do not run against a real account or deploy as part of implementing this plan unless separately requested.

## Deliberately excluded

Hourly scheduling, daily reports, streaks, productivity scores, automated rescheduling, AI-generated plans, reminders, collaboration, recurring work, arbitrary canvas drawings, and a second complex task manager.

## Start the later Codex process

Use this worktree and branch only. Read this document, README, PRODUCT, and DESIGN; inspect current code before editing. If `master` advanced, fetch and incorporate it without discarding this plan or the user's local changes. Implement the six steps, run the meaningful checks, and update the same PR with a short description of the final implemented feature and its validation. Do not merge the Calendar Journal branch into this option.
