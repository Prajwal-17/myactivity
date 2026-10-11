# Calendar Journal

> A calm month calendar opening into a week spread of intentions, day notes, and evidence.

## Quick decision

- **Best for:** reflecting on a few meaningful outcomes without maintaining task cards.
- **Main interaction:** write a short intention, put optional work notes on dates, and record what actually happened.
- **Week:** an outcome margin beside a seven-day writing surface, with no hourly slots.
- **Review:** a saved spread pairing original intentions with accomplishment entries and a short reflection.
- **Tradeoff:** less card management and richer context; recording an accomplishment is a deliberate writing action rather than checking a planned work card.
- **Alternative:** Calendar Board is a spatial board where dated cards are moved and completed directly.

This document records the original implementation plan. Calendar Journal code is now on this branch, independently of Calendar Board.

## Implementation and verification status

The branch now includes the journal schema/additive migration and API, month/week writing, frozen weekly/monthly review revisions, curiosity, selected task imports, shared save/account boundaries, Earlier notes compatibility, responsive layouts, and product documentation. See `src/features/journal/`, `src/features/curiosity/`, and `drizzle/0002_calendar_journal.sql`.

Thirty-two journal repository/date tests and three save/account-isolation tests pass against a real migrated SQLite/D1 fixture, using a Node test-runner fallback because the environment lacks Vitest. `git diff --check` passes. Full `pnpm check`, `pnpm lint`, `pnpm test`, and `pnpm build` remain blocked by missing baseline dependencies (Vitest, Markdown packages, and Geist). `pnpm test:journal` was added with 1440/768/390px light/dark fixtures, but browser execution is blocked by Chromium sandbox restrictions; `pnpm test:week` is also pending. No screenshot verification is claimed. Dependency installation and elevated verification requests were canceled before execution. The PR is published for review with these validation limits recorded.

## Scope and repository baseline

Repository: `Prajwal-17/todo`. Base: `master` at `fcb844b4a269f655eb2588d41e324b998c61acd5`.
Plan branch: `calendar-journal`. Worktree: `/workspace/work/calendar-journal`.

The app already has `/week`, dated/timed tasks, a Markdown weekly plan/review dialog, user-isolated D1 resources, and optimistic task writes. Use React/TypeScript, Vinext route conventions, Drizzle/D1, Better Auth, TanStack Query, and the existing UI primitives. This feature adds a planning journal, not a replacement for the existing task system.

Reuse `src/lib/dates.ts` for India-local day keys and Monday-start weeks; request/authentication helpers from `src/app/api/_lib/api.ts`; `AccountBoundary`; Geist, Phosphor icons, and the semantic light/dark palette in `DESIGN.md` and `src/app/globals.css`.

The sweet spot between canvas and text is a fixed set of editable boxes attached to a calendar: outcomes in one margin, short writing areas inside dates, and a reflection panel. Use native DOM, not a drawing engine, a rich-text dependency, or a general block editor.

## UI: calendar and weekly spread

### Month

```text
October 2026          <  Today  >             Month | Week | Review
Focus: Make the first demo useful                         Edit

       Mon       Tue       Wed       Thu       Fri       Sat Sun
       5         6         7         8         9         10  11
       Sketch    Read                Draft     ✓ Demo
       ----------------------------------------------------------
       12        13        14        15        16        17  18
       Polish              Share

Selected week · Oct 5–11                              Open week
Intentions: A useful demo · Understand sync · Explore local models
Curiosity
```

- The complete month is the landing view of this feature. Use a flat calendar grid with subtle lines and brief text entries, rather than a stack of movable cards in every cell.
- Day entries are short planned work notes. A check icon and **Done** label indicate accomplishment entries. Never mark a planned note completed merely because there is writing beneath it.
- Clicking a day selects it and opens a small **Plan / Record** composer. Plan adds a rough dated note; Record adds an actual event with an explicit actual date.
- Show at most two brief entries per day with an overflow action. The selected-day panel reveals all plan notes and actual entries in separate groups.
- Clicking a week label opens that entire week; a footer strip previews its few outcomes without trying to squeeze them into individual days.
- Monthly focus is one short line, with an optional short supporting note on expansion. Month navigation and Month/Week/Review remain consistent with the week view.
- Keep the calendar clean: no heatmaps, percentage rings, activity totals, or overdue colors.

### Week spread

```text
Oct 5–11                                 Month | Week | Review

INTENTIONS                 THIS WEEK
01  Show a useful demo      Mon 5   Sketch the flow
    [intended]             Tue 6   Read about sync
02  Understand sync        Wed 7
    [progressed]           Thu 8   Draft a demo
03  Explore local models   Fri 9
    [intended]             Sat 10  ✓ Shared the demo
                           Sun 11
+ Intention                + Record something accomplished
Browse curiosity

Earlier weekly notes, when present
```

- Desktop uses an approximately 280px intentions margin and a wider day-note surface. The seven dated boxes form a compact two-column arrangement or vertical stack with clear day headers, not seven narrow task columns.
- Outcomes are short, numbered writing blocks with optional notes. Suggest a few; do not impose a score or require every outcome to have a date.
- The dated boxes are expandable and accept short titled notes. There is no daily prompt, empty-state guilt, required daily entry, or report to submit.
- A planned day note can refer to one intention, or stand alone. Adding a day note is optional; an entire week can contain only three undated intentions.
- Each day box separates **Plan** from **Recorded** with quiet labels. Planned notes use an outlined intent marker; actual accomplishments use a green check plus text, while progress notes use a neutral **Progress** label.
- **Move** on a planned note opens a date picker. Calendar click or keyboard is the primary scheduling mechanism; dragging is unnecessary for the first version.
- **Record** opens one short text field, defaults the actual date to today, and optionally associates an outcome or planned note. No title-to-task conversion or checkbox syntax is required.
- **Mark achieved** on an outcome opens a small completion note and actual-date control, then creates a linked achievement entry. Other records can mark progress without achieving the outcome.
- Browse curiosity in a small side sheet and use **Use as intention**. The question can become an outcome without a scheduled day.

### Review spread

```text
Review · Oct 5–11                              Week | Month

INTENDED                          WHAT HAPPENED
Show a useful demo                ✓ Shared the demo · Sat
Understand sync                   Progress: found the cause · Tue
Explore local models              No record yet

Original day notes                Recorded outside the plan
Fri: Draft a demo                 ✓ Fixed a production issue · Wed

Carry forward or let go:
Understand sync                   Choose week… | Let go
Explore local models              Choose week… | Let go

Progressed / Did not / Change next time           Save review
```

- Pair each original intention with its recorded evidence. An outcome's current title may be shown as a secondary line; original intent stays visible.
- Show original day notes below the outcomes with their initial date and current resolution. A note is an intention to work, not proof of completion.
- Give unassociated accomplishments their own **Outside the plan** section. The user can record important work even with an empty plan.
- Separate **Progress** from **Achieved**. A progress record explains movement without pretending the outcome was finished; the user still chooses what to do with the unfinished intention.
- Each unfinished outcome and unresolved work note offers **Carry forward** or **Let go**. Carry forward requires a chosen target week/date. Let go keeps the source in history with a dropped label.
- **Save draft** preserves reflection without resolving everything. **Save review** closes this period only when its unresolved commitments have explicit decisions. A dated note associated with a completed record is resolved, without automatically achieving its outcome.
- The three reflection prompts are **What progressed?**, **What did not?**, and **What will I change?** They support brief plain text, not a mandatory essay.
- Month review opens a reading spread with the original monthly focus, weekly intentions, actual work in that month, saved weekly reflections, and a separate monthly reflection. It does not repeat closed weeks' carry decisions.
- Review history uses calendar navigation and saved week/month links. Do not introduce a dashboard of statistics.

### Curiosity

- `/curiosity` is a quiet list of questions and topics, with one capture field and optional notes.
- Keep questions unscheduled. **Use as intention** asks for a target week, creates a journal outcome, and keeps the source question.
- Show an unobtrusive link to the last exploration, and permit a later deliberate reuse. Archive removes a question from the active list without erasing earlier intentions or evidence.
- Open the list from the weekly margin so choosing an exploration feels like part of planning, not backlog triage.

## Why the workflow differs from Calendar Board

The central object here is a weekly intention with evidence. Day notes say when work might happen; they do not carry a task-style completed checkbox. Actual entries describe what happened and can reference an intention or a planned note. Outcome achievement is a deliberate assessment supported by a recorded entry.

For example, write **Understand sync** as an undated intention, put **Read about sync** on Tuesday, and record **Found the race condition** on Wednesday as progress. The week review can show meaningful movement while the outcome remains unfinished. Carrying it forward preserves that context. Calendar Board instead lets the user directly complete a work card and separately resolve its outcome.

## Visual and interaction quality

- Keep the editorial structure flat: a strong date heading, quiet section labels, fine borders, and generous writing space. Use the app's existing graphite/platinum surfaces; no paper textures or ornamental notebook graphics.
- Outcomes look like short bordered writing blocks. Day notes look like small text tiles inside dated boxes. This supplies structure without becoming an endless document or generic task board.
- Keep lime for selection, primary actions, and focus; green for achieved/actual labels. Status words and icons must communicate the state without relying on color.
- On mobile at 760px and below, show a fitting complete month grid with shortened entry previews and a selected-day detail area below. A week opens with intentions first, a compact seven-date strip, and one selected-day writing area. Review pairs stack intention then evidence in reading order.
- Capture and editing use the current dialog/drawer primitives with one scroll region and reachable save actions. A long note must not push its controls off-screen.
- Offer keyboard selection/add/edit/move and visible focus; avoid shortcut handling inside text fields. Use named date controls, meaningful empty states, and reduced motion.
- Use explicit Save for writing editors and review drafts. Retain text on failure, show local retry, and protect dirty drafts on navigation. Date moves may be optimistic, but unrelated writes must stay usable.

## Planning, evidence, and historical truth

1. **Draft versus original:** weekly intentions may be edited freely until the first **Set intentions** save. That action captures their original text. Later changes preserve the originals; adding another intention after that creates a new original entry labeled **Added later**. No automatic Monday snapshot is claimed.
2. Day notes save immediately through their editor, even before intentions are set. Each note captures its original title/date on its first save. They never require an outcome or a whole-week planning ceremony.
3. `weekStart` is immutable on an outcome or planned note instance. Same-week date moves update current date only. Cross-week carry closes the source and creates a linked successor; retain the original text, dates, and lineage.
4. Records have an actual local day and a timestamp, independent of planned dates. A user can record past work, progress, or an unexpected accomplishment without a plan.
5. A record optionally references one outcome and one planned note from the same owner. Evidence may occur after the source's week ends. Show it by actual date and in its linked intention's review, without making it appear planned in the later week.
6. Linking an accomplishment to a planned note resolves that note as fulfilled. A progress-only record does not fulfill it. An outcome is achieved only through the explicit **Mark achieved** action; fulfilled notes alone do not achieve it.
7. Undoing an achievement or changing an evidence link recalculates the affected live disposition: a note returns to open when its last accomplishment link is removed, and an outcome's achievement entry is withdrawn when the achievement is undone. Do not erase already saved review snapshots.
8. Carrying an outcome previews its open associated notes. The user selects which to carry. Others can remain as standalone source-week notes or be explicitly let go; completed evidence is never moved into the new week's plan.
9. Carry is atomic and idempotent. A second request cannot create another successor. Repeated carries retain a readable chain with each source period's decision.
10. Existing task completions can be copied into the journal through **Include completed tasks** in Record/Review. Import only selected tasks, preserve their labels and actual dates, retain an optional source reference and stable source key, and prevent duplicate imports. Do not infer achievement from task titles or automatically import the entire workspace.
11. Monthly planned notes use their original date's month. Undated intentions use their Monday-start week's month; label them **Week of …** and include each once. Actual records use their actual day's month. An overlapping week is accessible from both months, but its undated intentions have only one rollup owner.
12. A same-week move into another month appears as **Moved to …** in the original month's review. Monthly closure does not force a still-valid future intention into another carry/drop decision.
13. Review snapshots freeze the original intentions/notes, actual entries, achievement/disposition decisions, focus, and reflections at save time. A later edit offers **New changes since review** and an explicit revise action. Old revisions remain readable even after a task, question, or live journal entry is deleted.

## Data and API design

Add an additive D1 migration generated from Drizzle. Preserve existing tables and migrations.

| Resource             | Minimum fields                                                                                                                                                                                                   |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `journal_weeks`      | Composite owner/week key, `intentionsSetAt`, validated immutable-original intention map in `originalIntentionsJson`, revision, timestamps                                                                        |
| `journal_outcomes`   | ID, owner, immutable week, lineage/source/successor IDs, current title and optional note, position, `state: intended/achieved/carried/dropped`, optional source curiosity, revision, timestamps                  |
| `journal_day_notes`  | ID, owner, immutable week, original/current title and date, optional body/outcome reference, position, `state: open/fulfilled/carried/dropped`, lineage/source/successor IDs, revision, timestamps               |
| `journal_records`    | ID, owner, `kind: progress/accomplishment/achievement`, actual local day, title, optional detail, outcome/note references, optional source task and stable source key, withdrawn timestamp, revision, timestamps |
| `journal_months`     | Composite owner/month key, current focus and optional note, original focus from first nonempty save, timestamps                                                                                                  |
| `journal_reviews`    | Owner, period type/start, `status: draft/closed`, revision, validated snapshot JSON, three reflection fields, saved timestamp; unique owner/period/revision                                                      |
| `curiosity_items`    | ID, owner, question, optional note, position, archived timestamp, timestamps                                                                                                                                     |
| `journal_operations` | Owner, client operation ID, action kind, result resource IDs, created timestamp; unique owner/operation ID for atomic retry deduplication                                                                        |

The weekly original map is a small bounded snapshot of committed intentions, including ID, original title, initial position, captured timestamp, and whether added later. The server creates original entries on Set intentions and appends new IDs after that, never overwriting old entries. Before Set intentions, uncommitted outcomes remain drafts: preview them in planning, but label them as drafts in review and exclude them from the committed-plan comparison. Review closure either commits those drafts explicitly or discards them explicitly.

Use `YYYY-MM-DD` for intended/actual dates and ISO UTC timestamps for save times. Check real calendar dates, Monday-start week keys, date-within-instance-week for planned notes, same-owner relationships, allowed state transitions, text lengths, and bounded JSON. Add owner/week, owner/original-date, owner/actual-date, and owner/period indexes. Make imported non-null source keys unique per owner. Keep copied labels/history if task or curiosity foreign keys become null.

Proposed APIs under `/api/journal`:

| Endpoint                                                    | Contract                                                                                                                      |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `GET /month?month=YYYY-MM`                                  | Focus, bounded grid plan/record summaries, week previews, saved review metadata; review queries include original-date history |
| `GET /weeks/:weekStart`                                     | Draft/committed outcomes, original map, day notes, associated evidence, review metadata, optional legacy note text            |
| `PUT /weeks/:weekStart/intentions`                          | Explicit Set intentions/edit intentions, expected revision; capture originals for new IDs only                                |
| `POST /day-notes`, `PATCH /day-notes/:id`                   | Create/edit short planned writing blocks; preserve server-owned originals                                                     |
| `POST /records`, `PATCH /records/:id`                       | Record/correct/withdraw actual work, progress, or selected task import; atomically recalculate affected note dispositions     |
| `POST /outcomes/:id/achieve`                                | Create achievement evidence and mark outcome achieved atomically; actual date required                                        |
| `POST /outcomes/:id/resolve`, `POST /day-notes/:id/resolve` | Carry, drop, or explicit reopen; chosen target and expected revision; same-week note moves update only current date           |
| `PATCH /months/:month`                                      | Current focus/note while preserving original focus                                                                            |
| `GET /reviews?type=…&start=…`, `POST /reviews`              | Read revisions; save draft, close, or revise server-built snapshots                                                           |
| `GET/POST /curiosity`, `PATCH /curiosity/:id`               | Capture/edit/archive                                                                                                          |
| `POST /curiosity/:id/use`                                   | Create a draft weekly intention in the chosen week, idempotent per operation                                                  |

Use the existing authenticated `route`/`identity` pattern, sparse writes, and Zod validation. The server owns original maps and ownership; never accept a client rewrite of original intent. Use client-generated operation IDs for create/carry/achievement retries and expected revisions for mutation conflicts. Return 409 for stale data and preserve editor drafts for retry.

Persist operation IDs under a unique owner/operation key so retries return their original result. Use D1 batch transactions for intention-save-plus-original capture, achievement-plus-record creation, record relinking-plus-disposition updates, and source-plus-successor carry. Guard every constituent write against expected revisions; if a precondition fails, neither half may be written. A zero-row update does not itself roll back a D1 batch: use conditional inserts/updates to enforce the invariant and test competing carry/achievement requests. Reviews are server-materialized from persisted records after pending writes settle, so they cannot silently omit unsaved evidence.

## Code placement and integration

- Add thin `src/app/(workspace)/calendar/page.tsx` and `curiosity/page.tsx` route entry points.
- Use `/calendar?month=2026-10` for month, `/calendar?week=2026-10-05&view=week` for a spread, and `/calendar?period=week&start=2026-10-05&view=review` for review. `/calendar` defaults to the current month; validate URL state and preserve back/forward.
- Feature files belong in `src/features/journal/`: `CalendarJournalPage`, `MonthOverview`, `WeekSpread`, `IntentionsMargin`, `DayNoteBox`, `RecordComposer`, `ReviewSpread`, `journal-api`, `journal-queries`, and domain/date/rollup helpers. Curiosity behavior lives in `src/features/curiosity/`.
- Keep route files thin. Share only the authenticated navigation shell, not the existing task-specific `Workspace` drag context, task editor state, or task-only `WorkspaceSync` mutations.
- Use owner-keyed TanStack Query queries with explicit save mutations, local editor drafts, and a small pending-write registry. Serialize dependent writes per resource; writes to other weeks/records should remain available. Failed drafts survive dialog reopening within the session; show Retry.
- Register journal pending saves with `SyncStatus`, account sign-out, and navigation-away handling. Clear caches/drafts/pending state on account changes, and prevent committing an old owner's draft after a new account boots.
- Extend `View`, route/navigation helpers, and desktop/mobile navigation so calendar and curiosity do not fall through to `upcoming`. Calendar is prominent on desktop and a primary mobile tab; Curiosity opens from the calendar header. Existing task Week, Someday, and Projects stay reachable.
- Keep `/` redirecting to `/week` in this first feature build. The new Calendar destination owns this experience; decide on an app-wide default after reviewing the alternatives.
- Keep `weekly_notes` and `/api/weeks/:weekStart` compatible. Include existing Markdown plan/review as **Earlier notes** in the spread, accessible through the existing editor. Do not parse old text into structured intentions or fabricate original history from today's task dates.
- Update `PRODUCT.md`, README, and DESIGN after implementing the journal so the stated absence of a monthly calendar and current weekly-note descriptions match the new feature.

## Implementation sequence

1. **Intention/evidence model:** define types, additive schema/migration, validators, pure date/rollup helpers, repository/API methods, original-map capture, carry semantics, and transactional achievement/evidence changes.
2. **Month and quick writing:** add the shared shell/nav, month grid and focus, selected-day Plan/Record composer, overflow panel, persistent notes/records, save failures, and URL navigation.
3. **Week spread:** implement draft/Set intentions behavior, outcome margin, day boxes, optional association, date moves, evidence recording, progress-versus-achievement, and keyboard/mobile layouts.
4. **Review:** pair originals and evidence, label later/unplanned work, resolve unfinished intentions/notes, save drafts and frozen revisions, browse previous periods, and implement monthly rollup/reflection.
5. **Curiosity and existing-work inclusion:** capture/archive questions, use as draft intention, preserve references, explicitly import selected task completions, and deduplicate imports.
6. **Polish and regression:** complete responsive layouts, both themes, save/sign-out integration, conflict/retry handling, legacy weekly notes, task-route regression, and product documentation.

Complete all six steps before calling the feature implemented. A week note editor alone, a calendar-only mockup, or browser-only persistence does not satisfy this plan.

## Acceptance and verification

Follow the API-intercepted browser fixtures in `tests/week.browser.ts` and the in-memory D1 resource test pattern in `tests/resources.test.ts`. Include the new additive migration in that harness's explicit migration list.

- Save three undated intentions without any daily work note. They survive reload and are readable in week/month context.
- Edit draft intentions before Set intentions, then commit them. Later title changes preserve the committed originals; later additions are labeled accurately. Review handles remaining drafts explicitly.
- Create a planned day note independently of outcomes. Move it in the same week and then carry it across weeks/months. Source review preserves original date/text, and retries create exactly one successor.
- Record progress against an outcome and observe it remains unfinished. Record an accomplishment against a planned note and observe that note is fulfilled without automatically achieving the outcome.
- Mark an outcome achieved with an actual date; Undo updates the live state atomically. Remove the last accomplishment link and verify the affected day note reopens. Saved review snapshots remain unchanged.
- Record unexpected work with no plan. Explicitly import one completed task twice; the second import creates no duplicate, and later task rename/deletion leaves the recorded accomplishment intact.
- Save a draft review with an unfinished outcome; closing requires choosing a target week or Let go. No automatic next-week carry occurs.
- Review an old week after correcting a record or deleting a source question. Original snapshots remain readable, and explicit revision produces a new saved version.
- Record in a new month against an old week's intention. It appears in the new month's actuals and the source intention's evidence, without duplicating an undated intention across monthly rollups.
- Verify Dec/Jan week boundaries, month-end moves inside one week, leap-day date validation, and completion-day conversion in India time.
- At 1440px, 768px, and 390px, use month/selected-day/week/review, edit long notes, and retain reachable actions. Verify light/dark, keyboard-only navigation, reduced motion, and touch emulation.
- Simulate load/save failure, stale intentions revision, carry retry, and achievement transaction failure. Writing stays available, no half-completed achievement/carry is persisted, and unrelated resources still save.
- Verify signed-out access, cross-owner references, and account-switch cache/draft isolation. Existing task scheduling, weekly notes, project navigation, and sign-out with pending saves still work.

After implementation run `pnpm check`, `pnpm lint`, `pnpm test`, and `pnpm build`. Add and run a focused journal browser command, plus `pnpm test:week` for existing behavior, against an isolated local server with API fixtures. Inspect screenshots. Do not write to a real account or deploy as part of this plan unless separately requested.

## Deliberately excluded

Hourly scheduling, mandatory daily logs, streaks, scores, automatic scheduling/carryover, AI-written reflections, reminders, collaboration, recurring work, full canvas tools, rich-text block editors, and a second task backlog.

## Start the later Codex process

Use this worktree and branch only. Read this document, README, PRODUCT, and DESIGN; inspect current code before editing. If `master` advanced, fetch and incorporate it while preserving this plan and user changes. Implement the six steps and meaningful checks, then update this PR with a concise title/description for the resulting feature. Do not merge the Calendar Board branch into this option.
