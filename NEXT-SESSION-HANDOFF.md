# MyActivity revamp — context handoff (2026-11-29)

Handoff from the session that finished implementation through phase 5 and ran
verification. Worktree: `/mnt/hdd/code/t3-home/worktrees/myactivity/t3-564d39cd-90eef941bfc9f2f9`
(branch `t3/google-calendar-dark-ui-and-calendar-plan`).

---

## 1. What was implemented (by roadmap phase, docs/revamp/08-implementation-roadmap.md)

| Phase                                 | Status                       | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ------------------------------------- | ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 · Design foundations                | **Done, committed**          | Commits `4eadf02` (scoped planner design tokens), `e2c2cf4` (dark accent palettes, task editing). Tokens authored in `packages/shared/src/design-tokens/styles/tokens.css`, generated palettes + native colors via `pnpm --filter @myactivity/shared generate`, theme bootstrap in `apps/web/src/lib/theme.tsx` + `index.html` prepaint (`tests/theme-bootstrap.test.ts`).                                                                                                                                                                                                                                                                                                        |
| 2 · Application shell                 | **Done, committed**          | `e2d3d98` reworked app shell/calendar surfaces; new `features/workspace/PlannerShell.tsx` (rail + drawer), `MobileNavigation`, route layout split in `routes.tsx`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 3 · Shared components + additive data | **Done, uncommitted**        | Migrations `drizzle/0007_workspace_change_log.sql`, `0008_task_day_part.sql`, `0009_planner_notes_cleanup.sql` (+ meta snapshots). `dayPart` wire field through `domain/{types,task-resources,workspace-sync}.ts`, `api/{local-snapshot,persistence,index,local-workspace}.ts`, server `routes/tasks.ts` + `_lib/resources.ts`, `apps/web/src/store.ts`. Sparse legacy patch semantics (date clear wipes dayPart/time/end atomically; legacy `time: null` clears `end_time`). Staged task-tree deletion with `notBefore = +8000ms`, undo after reload (`store.ts` undo toasts reconstructed from `stagedDeletes`), dedup/recheck in `packages/shared/src/api/local-workspace.ts`. |
| 4 · Pages and features                | **Done, uncommitted**        | Today / Inbox / Upcoming (`WeekColumns` list-first) / Projects / Notes (`features/notes/NotesPage.tsx`, server `routes/notes.ts`, `_lib/notes.ts`, shared `domain/notes.ts`) / Settings (light/dark/system, palette picker removed). Day-part capture (`DayPartPicker`, `TodayPartSection`, `use-planner-day`). Kanban removed (`KanbanBoard.tsx`, `DarkPaletteControl.tsx`, `TaskDestination.tsx` deleted). Offline notes + offline task capture with queued replay verified in browser.                                                                                                                                                                                         |
| 5 · Interactions and motion           | **Mostly done, uncommitted** | Planner-side verified by tests: chip completion, duplicate, delete+undo, drag reorder (rank-only), offline capture→sync, conflict/failure toasts with retry. **Calendar-side suites FAIL** (see §4) — user explicitly said to set the calendar aside; do not spend time there unless asked.                                                                                                                                                                                                                                                                                                                                                                                       |
| 6 · Final polish and validation       | **Partial**                  | `apps/web/DESIGN.md` updated (uncommitted). `PRODUCT.md`/setup docs NOT yet updated. Full validation pass not completed.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |

Roadmap side-goals: Kanban removal ✔ · day-part scheduling compatibility ✔ ·
staged-delete/undo ✔ · standalone Notes contract (server routes, revision +
mutation receipts, 409 conflicts, `/sync include=notes`, snapshot migration) ✔.

## 2. Repository state

- Branch `t3/google-calendar-dark-ui-and-calendar-plan`, HEAD `4eadf02`.
- **~106 modified files uncommitted** (phases 3–5 work, +5319/−3261 lines) plus
  untracked: new migrations + meta, `features/notes/`, `PlannerShell.tsx`,
  `TodayPartSection.tsx`, `use-planner-day.ts`, `DayPartPicker.tsx`,
  `TimeGutter.tsx`, `use-draft-guard.ts`, `planner-viewport.css`,
  server `routes/notes.ts`, `routes/sync.ts`, `_lib/notes.ts`, `_lib/file-cleanup.ts`,
  `tests/revamp.browser.ts`, `tests/theme-bootstrap.test.ts`,
  `packages/shared/src/domain/notes.ts`, `tests/workspace-delta.test.ts`.
- Root `task-composer-mockups.html` is a **tracked** file with a big uncommitted
  mockup payload (design-scratch from exploration). Decide: commit deliberately
  or restore from HEAD. Do not blindly commit.
- `demo.png` and `apps/web/probe.mjs` (scratch from debugging) were deleted.
- Nothing has been pushed; no PR exists.

## 3. ⚠️ Incident the next agent must know about

While debugging, a `git checkout <7 files>` reverted revamp-era working-tree
changes (Workspace.tsx, WeekColumns.tsx, WeekTimeGrid.tsx, useWorkspaceShortcuts.ts,
WorkspaceCommands.tsx, Sidebar.tsx; MonthGrid.tsx came back from the index).
All six were **recovered** from OpenCode's snapshot object store and re-verified
(typecheck/build/tests). Recovered copies are also backed up at
`/tmp/opencode/recovered-latest/apps/web/src/...` (volatile) and the raw blobs
live under `~/.local/share/opencode/snapshot/fac69ade79831428eb71da78e0416d0f9a0234f4/e3438cb4e4cd41bae3b9a7bb8c329142a3d5a2fd/objects`
(zlib git objects; blob for Workspace is `b97f10206943…`, plus a tree-walk
snapshot batch at mtime 1795888217). **Recommendation: `git diff` these six
files once before committing to confirm they look sane.**

## 4. Verification status

Verified passing (current tree): `pnpm check`, `pnpm lint`, `oxfmt --check .`,
web unit 117/117, shared 51/51, mobile 25/25, production build, browser suites
`pwa`, `week`, local `revamp`, `local-features`.

**Not re-run since the last code changes** (low risk, but run before committing):
production `auth/editor/startup/task-links/attachments/keyboard/commands/calendar-all-day/dialog-density/responsive-surfaces/schedule` and local `local-dev/copy-ui/workspace-performance/realtime`.

**Known failures — calendar suites (user said: ignore/put aside):**
`calendar-grid`, `calendar-month`, `calendar-agenda` (plans/05 Phase 4/5 suites).
Root causes found while debugging (leads, not fixes):

1. **Month view, overflow popover** — portaled popover content is a React child
   of the day cell; synthetic clicks bubble to the cell and navigate to Day
   view. PARTIALLY FIXED: `MonthGrid.tsx` PopoverContent now
   `stopPropagation()`s clicks. A second related defect remains.
2. **Month view, Escape** — double-click a chip → editor opens (focus verified
   inside the dialog), but **Escape does not close it** (Close button works).
   Something swallows/intercepts Escape before Radix; check `use-draft-guard.ts`
   (`useBlocker`) and global keydown listeners. Note: my simplified debug mocks
   also crashed `TaskAttachments` (`attachments.filter` on undefined) when the
   `/attachments` mock returned `{}` — that crash was mock-only, not app code.
3. **Day grid (calendar-grid)** — resize-drag live `role=status` preview
   (`10:00 AM – 11:30 AM`) never appears; inspect `TimeGridBlock`/`useGridDrag`
   resize path and the live-region text format.
4. **Agenda (calendar-agenda)** — after `[data-agenda-more]` click the
   `2026-12-25` day never renders; inspect `AgendaView` window expansion.

These tests were rewritten by the previous session to assert the _current_
flow, so they are real regressions, not stale tests — but they are legacy
calendar behavior the plan deliberately keeps on the baseline.

## 5. Commands

```sh
pnpm check && pnpm lint && pnpm exec oxfmt --check .
pnpm --filter @myactivity/web test:unit
pnpm --filter @myactivity/shared test && pnpm --filter @myactivity/mobile test
# browser suites (self-manage their servers; need Chromium; ~1–2 min each filter)
pnpm --filter @myactivity/web exec vitest run tests/browser.test.ts \
  -t 'production browser.*(pwa|week)|local browser.*(revamp|local-features)'
pnpm --filter @myactivity/web exec vitest run tests/browser.test.ts   # everything
pnpm --filter @myactivity/shared generate   # after editing design tokens
```

## 6. Suggested next steps

1. Review the recovered six files (§3), the `task-composer-mockups.html`
   question, then commit phases 3–5 (logical commits, no screenshots/outputs).
2. Update `PRODUCT.md`/setup docs (phase 6) to match shipped routes/Notes.
3. Run the never-re-run suites listed in §4.
4. Only if the user reopens calendar work: the four leads in §4.
5. Do NOT commit outputs/test-runner logs, `demo.png`, or scratch mockups.

## 7. Working agreements (from AGENTS.md, learned the hard way)

- Node 24, pnpm 12.4.1, `pnpm install --frozen-lockfile`.
- Colors only in `tokens.css` → run shared `generate`; never edit generated files.
- Never `git checkout` paths to "revert" — there are hours of uncommitted work;
  use targeted `git restore` after triple-checking, or edit precisely.
- `python3 - <<PY` file rewrites are the established editing pattern here; keep
  them surgical and run oxfmt after.
- Credentials/production bindings stay untouched; local-dev email entry is
  dev-gated; exclude backend bypass from production builds (already true).
