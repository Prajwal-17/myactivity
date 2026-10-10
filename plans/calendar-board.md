# Calendar Board

> A month of movable work cards, with a small shelf of weekly outcomes.

## Quick decision

- **Best for:** thinking spatially and changing rough plans directly on the calendar.
- **Main interaction:** click a day, type a short card, move it when plans change, mark it finished when it actually happens.
- **Week:** a few undated outcome cards above seven day columns.
- **Review:** an original-plan column beside actual accomplishments, followed by three short reflection fields.
- **Tradeoff:** the clearest calendar-first experience; card dragging and historical moves need careful implementation.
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

Use ordinary accessible DOM cards snapped into dates or the weekly shelf. The user gets boxes they can write in and move, without zooming, drawing tools, connectors, arbitrary positioning, or a full document editor.

### Month

```text
October 2026        <  Today  >        Month | Week | Review
Monthly focus: Make the first demo useful                       Edit

        Mon        Tue        Wed        Thu        Fri       Sat Sun
W41     5          6          7          8          9          10  11
        [Sketch]   [Explore]              [Draft]    [✓ Demo]
        [Review]                         +2 more
        -----------------------------------------------------------
W42     12         13         14         15         16         17  18
        [Polish]               [Share]

Curiosity                                               + Question
```

- The month occupies the main surface. A single line of monthly focus sits above it; allow wrapping to two lines.
- Use a Monday-first grid with adjacent-month dates visible but subdued. Week labels open that full seven-day week, including dates outside this month.
- Day cells show up to three brief one-line cards; `+N more` opens the day panel. Opening a card reveals its full title and optional note.
- Clicking empty day space or its add control opens one title field. Enter saves, Escape cancels. No project, time, priority, or deadline is required.
- A card can move to another day by drag or by its **Move** date picker. Drop targets show a quiet lime outline and announce the destination.
- Planned cards have an outlined marker. Completed cards have a green check and a small **Done** label; dropped and moved cards appear in review, not as active plans.
- A compact **Plan / Done** filter changes display only. In **Done**, cards are placed on the actual completion date. **Plan** places them on the current intended date and retains completion styling.
- Month navigation, a return-to-today control, and the Month/Week/Review switch are the only persistent toolbar controls.

### Week

```text
Oct 5–11                               Month | Week | Review
Outcomes this week                         + Outcome
[Show a useful demo] [Understand sync] [Explore local models]

Mon 5     Tue 6     Wed 7     Thu 8     Fri 9     Sat 10   Sun 11
[Sketch]  [Read]               [Draft]   [✓ Demo]
 +         +          +          +         +        +        +

Browse curiosity                          Review this week
```

- Default to roughly three outcomes through copy and spacing, with no arbitrary hard limit or score.
- Outcomes can stay on the shelf all week. They need neither a date nor child work cards.
- Optionally attach a dated work card to an outcome using **Supports outcome**. A shelf card is an outcome, and a day card is a possible work session; keep that distinction visible.
- Finishing a work card does not automatically achieve its outcome. The user explicitly marks an outcome achieved.
- Use **Move** on an outcome to choose a different week. Do not drag it into a day and silently turn it into a task.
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

- Original title and original intended day remain visible even after edits or moves. A detail line shows the latest intent when it differs.
- Label work added later in the period; label accomplishments with no matching plan **Outside the plan**.
- **Add accomplishment** records short text and the actual date, without requiring a preceding plan.
- Put outcome results in their own short section above work accomplishments. Do not count an achieved outcome and its supporting work as two copies of the same work.
- An unfinished item offers **Move** or **Drop**, with no automatic carryover. **Save draft** allows unresolved decisions; **Save review** requires decisions for open items belonging to the closing period.
- Allow a brief note for an outcome that progressed without being achieved. It remains open until the user moves or drops it.
- Monthly review shows the original monthly focus, original intentions, actual work by completion date, weekly review links, and the same three prompts. It is a rollup with its own reflection, not a second set of weekly carryover actions.
- Navigate backward or select a month/week to revisit saved reviews. Saved reviews open as a stable reading view; **Edit review** is explicit.

### Curiosity

- A separate `/curiosity` page: one input, a quiet list of questions, optional short notes, and **Explore this week** / **Archive** actions.
- Keep active and archived views simple; no tags, ranking, backlog score, or due dates.
- Exploring creates a planning reference and leaves the original question intact. Show the latest explored week unobtrusively and allow deliberate exploration again.
- Do not populate calendar cells from curiosity automatically.

## Interaction and visual quality

- Desktop month width can grow to about 1280px; the current task workspace's 840px constraint should not squeeze this grid.
- Use quiet dividers, 8–12px card radii, a clear date hierarchy, and generous empty space. Avoid sticky-note textures and decorative colors. Use existing semantic tokens in both themes.
- At 760px and below, retain the complete seven-column month with small date cells and brief labels; show full entries below the selected day. The month must fit without horizontal page overflow.
- Mobile week keeps seven selectable dates above one selected-day stack, with the outcome shelf above it. Show the same information as desktop without requiring seven cramped columns.
- Mobile edits use the existing drawer patterns. On touch, use an explicit Move action by default; any drag handle must preserve normal scrolling.
- Provide keyboard add/edit/move/complete, visible focus, named date targets, screen-reader announcements, and a non-drag move action. Do not reuse calendar arrow shortcuts while the cursor is inside a text field.
- A completed card's **Undo completion** restores its intention. It does not silently change a saved review; mark that review as having newer changes.
- Show loading, empty, pending-save, retry, and invalid-date states. A failed move restores only that move; a failed text save keeps the draft.

## Behavior and history rules

1. **Original intent means first saved intent.** Capture title, date (possibly null), and week at creation. A later title/date edit updates current intent only. A new card created midweek has its own original intent and creation date; no fake claim that it was planned on Monday.
2. A planning instance belongs to one immutable `weekStart`. Moving within that week changes its intended date, including when the week crosses a month boundary.
3. Moving to another week closes the source as `rescheduled` and creates a linked successor in the target week. Preserve a lineage ID and source/target references. Reviews retain the source; only the successor is active.
4. Repeated moves retain the chain. The source title/date never changes. Repeating the same move request must not create another successor.
5. Completion has an independent `completedOn` date plus a timestamp. Default the date to today in India time and allow correction for past work. Never derive the actual date from the intended date.
6. An unplanned accomplishment is a completed work instance with `wasPlanned=false`, no original intended date, and an actual completion date. It can optionally support an outcome.
7. Task completions can be included using an explicit **Include completed tasks** picker in review. Copy their title/date into a planning accomplishment; retain an optional task reference and a stable source key to prevent duplicate imports. Reopening, archiving, renaming, or deleting a task must not erase a saved accomplishment or review.
8. Drop retains the historical instance with a dropped disposition. Before a review, offer Undo; after a saved review, reopening an intention requires an explicit action and leaves the snapshot unchanged.
9. Outcomes and supporting work resolve independently. Moving an outcome offers a preview of its open supporting cards; the user chooses which, if any, to move. Completed cards remain in history, and unselected work can remain without the old outcome link.
10. Dated monthly intentions belong to their original date's month. Undated outcomes belong to their Monday-start week's month and are labeled **Week of …**. Actual accomplishments belong to `completedOn`'s month. Display all overlapping weeks as navigation links but do not duplicate their undated outcomes in two monthly rollups.
11. If a same-week date move crosses a month boundary, show **Moved to …** against the original month. Monthly review must not force the future card to be dropped or carried again.
12. Save review snapshots on the server from persisted resources. Store original intentions, actuals, dispositions, relevant focus/outcome text, and reflections. Subsequent edits expose **New changes since review**; refreshing and saving a new revision is deliberate. Never recompute an old saved review solely from today's mutable task list.

## Data and API design

Add an additive Drizzle/D1 migration. Do not modify old migrations or reset existing data.

| Resource              | Minimum fields                                                                                                                                                                                                                                                                                                                                                                                         |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `planning_items`      | `id`, `userId`, `lineageId`, immutable `weekStart`, `kind: outcome/work`, `title`, `notes`, `originalTitle`, `originalDate`, `intendedDate`, `wasPlanned`, optional `parentOutcomeId`, `position`, `disposition: open/done/rescheduled/dropped`, `completedOn`, `completedAt`, optional `carriedFromId`/`carriedToId`, `sourceCuriosityId`, `sourceTaskId`, stable `sourceKey`, `revision`, timestamps |
| `planning_months`     | Composite owner/month key, current `focus`, immutable `originalFocus` from first nonempty save, timestamps                                                                                                                                                                                                                                                                                             |
| `planning_reviews`    | Owner, `periodType: week/month`, `periodStart`, `status: draft/closed`, `revision`, validated `snapshotJson`, three reflection fields, `savedAt`; unique owner/period/revision                                                                                                                                                                                                                         |
| `curiosity_items`     | Owner, ID, question, optional note, position, archived timestamp, created/updated timestamps                                                                                                                                                                                                                                                                                                           |
| `planning_operations` | Owner, client operation ID, action kind, result resource IDs, created timestamp; unique owner/operation ID for atomic retry deduplication                                                                                                                                                                                                                                                              |

Use date-only keys for intentions and actual days; UTC ISO timestamps for audit/save times. Validate that dated work falls inside its instance week, outcomes have no intended date, actual dates are real calendar dates, and reference owners match. A completion can happen outside its planned week and must appear in the actual period as well as the source plan's review.

Index owner/week/position, owner/original-date, owner/completed-on, owner/period, and owner/curiosity-position. Make non-null source keys unique per owner. Optional task/curiosity foreign keys may become null on deletion; copied text, history, and source keys remain.

Proposed API under `/api/planning`:

| Endpoint                                       | Contract                                                                                                                                                                        |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /month?month=YYYY-MM`                     | Focus, bounded date grid data, applicable outcome summaries, saved review metadata; include original-date and completion-date history needed for review, not just current dates |
| `GET /weeks/:weekStart`                        | Outcome shelf, dated cards, closed source cards, optional legacy notes, review metadata                                                                                         |
| `POST /items`, `PATCH /items/:id`              | Validated create and sparse title/note/order patches; server owns original fields                                                                                               |
| `POST /items/:id/move`                         | Target date/week, expected revision, client operation ID; same-week update or atomic source-plus-successor write                                                                |
| `POST /items/:id/resolve`                      | Done with actual date, drop, or explicit reopen; expected revision                                                                                                              |
| `POST /accomplishments`                        | Record outside-plan work or selected task completion; source-key deduplication                                                                                                  |
| `PATCH /months/:month`                         | Current monthly focus; preserve first nonempty original focus                                                                                                                   |
| `GET /reviews?type=…&start=…`, `POST /reviews` | Read revisions, save draft or close/revise a server-built snapshot                                                                                                              |
| `GET/POST /curiosity`, `PATCH /curiosity/:id`  | Capture/edit/archive; owner scoped                                                                                                                                              |
| `POST /curiosity/:id/explore`                  | Create an undated outcome in an explicitly chosen week; idempotent per operation                                                                                                |

All handlers use `route` and `identity`. Do not accept client-supplied ownership or original-plan fields. Include same-owner checks for every relationship. Reject stale mutations with 409 and show reload/retry; use expected revisions for moves and review saves so concurrent tabs cannot overwrite decisions. Persist client operation IDs under a unique owner/operation key so retries can return the existing result. Cross-week moves use a single D1 batch transaction with conditional successor insertion and guarded source updates: if the expected revision does not match, neither half may be written. A zero-row update alone is not a transaction failure; explicitly enforce the invariant and test competing move requests.

## Code placement and integration

- Add thin routes `src/app/(workspace)/calendar/page.tsx` and `curiosity/page.tsx`.
- Calendar URLs: `/calendar?month=2026-10`, `/calendar?week=2026-10-05&view=week`, and `/calendar?period=week&start=2026-10-05&view=review`. Validate inputs and use browser back/forward; `/calendar` defaults to the current month.
- Build `src/features/planning/` with `CalendarBoardPage`, `MonthGrid`, `WeekShelf`, `WeekBoard`, `PlanCard`, `PlanEditor`, `ReviewPanel`, `planning-api`, `planning-queries`, and date/rollup helpers. Put curiosity behavior in `src/features/curiosity/`.
- Keep feature-owned planning state and write handling separate from the task-specific `WorkspaceSync`, whose changes contain only tasks and projects. Use TanStack Query for bounded server reads, local editor drafts, and ordered optimistic mutations per item. Writes to unrelated items remain usable; retain failed drafts and explicit Retry.
- Add a planning pending-write registry so `SyncStatus`, account sign-out, and navigation-away checks include planning saves. Clear owner-scoped query caches, pending writes, and editor drafts on account changes; never expose another account's cached plan.
- Use `AccountBoundary` and a shared navigation shell. Extract only the shell pieces needed from `Workspace`; do not wrap the planning grid in task-specific drag or editor state.
- Extend `View`, route helpers, desktop navigation, mobile navigation, and route tests so `/calendar` and `/curiosity` cannot fall through to `upcoming`. Add Calendar prominently before Week on desktop; mobile Calendar is a primary tab, with Curiosity reachable from the Calendar header. Keep existing task destinations reachable.
- Keep `/` redirecting to `/week` for this first feature build; the dedicated Calendar tab opens the new workspace. Changing the whole app's default landing route can be decided after trying the alternatives.
- Keep `weekly_notes` and its API intact. Show existing plan/review text in an optional **Earlier notes** section for that week. Do not parse Markdown into cards or claim to reconstruct historical plans from current task dates.
- Update `PRODUCT.md` to remove the old “no monthly calendar” constraint for this feature. Update README/DESIGN with actual behavior after implementation, not before.

## Implementation sequence

1. **Domain and history:** define validated types and pure date/rollup/state-transition helpers, additive schema/migration, repository methods, and API contracts. Prove original intent, cross-week move, actual-date inclusion, and user isolation before UI wiring.
2. **Month vertical slice:** shared shell, navigation, monthly focus, complete grid, quick add/edit, overflow/day panel, load/save/retry, and date-picker moves. A real saved card must survive reload here.
3. **Week and direct manipulation:** undated outcomes, optional supporting work, week navigation, drag targets/overlay, keyboard and Move alternatives, completion date, Undo, and cross-week moves.
4. **Reviews:** original/current/actual comparison, outside-plan accomplishments, selected task imports, explicit unfinished decisions, server snapshots/revisions, weekly history, and monthly rollup.
5. **Curiosity:** capture/edit/archive, drawer during planning, explicit exploration into a week, source linkage, and repeat exploration behavior.
6. **Polish and regression:** finish narrow/mobile layouts and both themes; verify keyboard/touch behavior, retry isolation, pending-save integration, existing task routes, and update product documentation.

The first implementation PR should deliver all six steps. Do not stop with a static mockup, localStorage-only prototype, or month grid that omits reviews and curiosity.

## Acceptance and verification

Use isolated API fixtures for browser checks, following `tests/week.browser.ts`, and the in-memory D1 harness pattern from `tests/resources.test.ts`. Update that harness's explicit migration list when adding the migration.

- Add an undated weekly outcome and a dated card with only a title. Both survive reload; the outcome never needs a day.
- Move a card within a week, across weeks, and across months. Original title/date remains visible, only one successor exists, and source reviews retain the move.
- Finish Friday's planned work on Saturday. Plan mode shows the Friday intention, Done mode shows Saturday, and review shows both accurately.
- Record unexpected work and deliberately include a completed existing task. Repeating the import creates no duplicate; deleting the task preserves the saved actual.
- For an unfinished outcome, save a draft with no decision; closing the review requires Move or Drop. No date change or rollover runs automatically.
- Save week/month reviews, then edit an item, archive its project, or correct an actual date. Saved revisions remain stable; explicit refresh produces a new revision.
- Complete work from an old week in a new month; the new month's actuals include it and the old week's original plan stays intact. Check a Monday-start week crossing Dec/Jan and leap-day validation.
- Curiosity remains off-calendar until Explore. Capture, archive, explore, and repeat exploration are accessible without a task backlog.
- At 1440px, 768px, and 390px, use the whole month, inspect overflow, select a day, edit with a long title, and navigate/review without clipped actions. Verify light/dark, keyboard-only, reduced-motion, and touch emulation.
- Inject load failure, text-save failure, stale revision, and move retry. Drafts remain available, rollback is local to the failed action, and independent saves still succeed.
- Verify signed-out routes and cross-owner reads/writes/references are rejected; switch accounts and confirm no previous planning data remains.

Run `pnpm check`, `pnpm lint`, `pnpm test`, and `pnpm build` after implementation. Add a focused planning browser command and run it alongside `pnpm test:week` against the local server with intercepted fixtures. Inspect screenshots as well as assertions. Do not run against a real account or deploy as part of implementing this plan unless separately requested.

## Deliberately excluded

Hourly scheduling, daily reports, streaks, productivity scores, automated rescheduling, AI-generated plans, reminders, collaboration, recurring work, arbitrary canvas drawings, and a second complex task manager.

## Start the later Codex process

Use this worktree and branch only. Read this document, README, PRODUCT, and DESIGN; inspect current code before editing. If `master` advanced, fetch and incorporate it without discarding this plan or the user's local changes. Implement the six steps, run the meaningful checks, and update the same PR with a short description of the final implemented feature and its validation. Do not merge the Calendar Journal branch into this option.
