# Verification record — 2026-10-11

## Environment and data boundaries

Tests used Node 24.19.0 and system Chromium 151.0.7922.173 in the todo cloud environment. Browser interactions were performed with Playwright against the rendered app, including clicks, typing, touch gestures, keyboard input, file selection/downloads, navigation, reloads and screenshots. No dedicated desktop/computer-use tool was exposed. Mobile results are Chromium viewport/touch emulation, not physical-device testing.

Two kinds of isolated data were used:

- Existing browser suites intercept API requests with synthetic fixtures. These verify UI behavior and controlled error/pending states, not production backend integration.
- `test:local` and `test:local-features` use actual local D1/R2 through `dev:local`, with generated `@example.test` users. No production accounts, records, OAuth settings, credentials, resources or deployments were changed.

## Feature checklist

| Feature / flow | Desktop | Mobile | Evidence / boundary |
| --- | --- | --- | --- |
| Neutral startup, signed-out redirect, protected deep links, delayed session/resources, authentication and resource error/retry | Passed | Passed | `test:startup`; fixture responses, 320/390/761/1280px |
| Google sign-in request, callback URL and failure display | Passed | Passed | `test:startup`; OAuth response mocked; real Google login unrun |
| Local email sign-in, same normalized email reopens workspace, different email isolated, sign-out revokes session, unauthorized cross-account writes | Passed | Passed | `test:local`; real isolated D1, 1280/390px |
| Production bypass rejection with direct requests, runtime flags, local cookie and client tampering | Passed | Same server boundary | `test:production-auth`; built Worker served locally |
| Someday / Week / project / account navigation, refresh, URL dates/layouts, back/forward, sign-out | Passed | Passed | `test:startup`, `test:local`, `test:local-features` |
| Task create/edit/cancel/reopen, long titles, Markdown notes/edit/preview/checklists, save/reload | Passed | Passed | `test:browser`; nine viewports from 320 to 1920px; local task persistence also tested |
| Complete/reopen/repeat completion, compact timestamps, failed reopen rollback, hide completed (including H shortcut) | Passed | Passed | `test:browser`, `test:local` |
| Task duplication, delete confirmation/cancel, delete/undo/reload | Passed | Passed | `test:local-features`; real local D1 |
| Subtask add/delete, completion visibility, expand/collapse, wrapped titles/links | Passed | Passed | `test:browser`, `test:links`, `test:week` |
| Date/time scheduling, calendar selection, AM/PM, remove date, cancel, failure/retry | Passed | Passed | `test:browser` and `SCHEDULE_ONLY=1 pnpm test:browser`; short-window coverage includes 800×450 |
| Week day/board layouts, day keyboard navigation, week navigation/swipe, selected date, task dragging, cancelled/no-op drops and persistence | Passed | Passed | `test:week`; desktop rail drops and parent/subtask date behavior; touch-emulated mobile |
| List/Kanban view, task order, grouped Week lists, concurrent saves/deletes and failed-write recovery | Passed | Passed | `test:browser` responsive workflows; controlled fixture requests |
| Weekly plan/review edit, Markdown preview, save/cancel and reload | Passed | Passed | `test:week`, `test:browser` |
| Project create/cancel, names/colors/random color, edit, archive/restore, delete/cancel with tasks retained in Someday | Passed | Passed | `test:local-features`; asserts HTTP 200 on project deletion and retained local tasks |
| Desktop sidebar toggle and project pagination boundaries; long mobile project directory, open/back | Passed | Passed | `test:local-features`; 24 synthetic projects expose pagination |
| Task project selection/move | Passed | Passed | `test:local-features`, `test:browser` |
| Attachment upload, download, cancel/delete with actual bytes/storage | Passed | Passed | `test:local-features`; local text file and R2 |
| Attachment loading/empty/failure/retry, image preview, zoom/pan/pinch, focus/keyboard, bounds | Passed | Passed | `test:attachments`, `test:browser`; synthetic image fixtures, 320/390/1280px |
| Multiple task/subtask links, URL preservation, hover/copy, labels, save/reload, wrapping | Passed | Passed | `test:links`; 320/390/760/1280px |
| Light/dark appearance, persistence, cross-tab updates, text contrast, no horizontal overflow | Passed | Passed | `test:browser`, `test:week`, `test:links` |
| Shortcut dialog, Alt+N, Ctrl+B, H, task/day keyboard controls | Passed | Emulated where applicable | `test:keyboard`, local suites and Week/browser suites; no physical mobile keyboard |
| PWA icon decoding, shared branding, cache update, offline route/sign-in refresh | Browser-independent assets | Passed | `test:pwa`; production Worker, 390px Chromium |
| 500-task render/performance regression | Passed | Unrun | `test:performance` uses desktop dev instrumentation |

## Failures found and resolved

- The broad browser suite's completion-time locator matched both desktop and mobile DOM copies. It now selects the visible time and still verifies the saved timestamp and repeat/failure behavior.
- Old tests expected retired task menus, shortcuts, weekly-note labels, DOM classes and a mobile Jump-to-today menu item. They now use the actual accessible controls, current-day tab and route behavior. Theme tests use mobile Profile and reopen the desktop sidebar after reload. Pending-save tests assert the current disabled Cancel behavior rather than trying to click it. Menu alignment checks measure label text consistently through wrapped spans.
- Real local project deletion returned **404 after successfully deleting the project** when it had tasks. D1's `meta.changes` includes foreign-key changes. Project and task deletion now check the owner-scoped row returned by `DELETE ... RETURNING`, so cascades do not cause false failures. Updating the SQLite test adapter to D1's total-change behavior reproduced two failures before the fix; both pass afterward. Real local project deletion now returns 200 and preserves the tasks in Someday.
- The label-text alignment check revealed the mobile Account menu item was 4 px left of the other labels. Shared page-action padding/gap now matches the layout/visibility controls.
- Initial Vite first-page compilation timed out. Warmed/restarted local-server runs completed; this was not recorded as passed feature coverage until rerun.

## Removal audit

Removed the complete standalone extension directory (manifest, popup/options pages, scripts, styles, icon and bundled font/license), extension test files, the extension test command and aggregate-runner import/call, documentation references and the pinned extension CSRF exception. Regression tests now reject extension origins. No npm package was extension-only: shared font/UI libraries and Vinext's React/RSC peer dependencies remain required. The lockfile is unchanged.

Also removed documentation for the nonexistent `db:seed-demo` command. Reference searches, dynamic import/runtime entry-point inspection and TypeScript unused-local/parameter checks did not verify additional safe source removals. Active web/PWA/attachment behavior was retained.

## Limits and unrun checks

- Real Google OAuth, production D1/R2, deployed behavior and real user records were deliberately not exercised. OAuth UI behavior is fixture-tested; backend integration uses the separate local store.
- Physical iOS/Android devices, Safari/Firefox, native software keyboards, OS-level PWA installation prompts and real third-party link destinations were not exercised.
- All supported attachment MIME types and the exact 30 MB boundary were not uploaded through the UI; validation has unit coverage and UI checks use representative image/text fixtures.
- Cross-project and cross-level drag combinations are not exhaustively UI-tested; their ordering, hierarchy and ownership logic also has unit coverage.
- This is a feature-level checklist, not a claim that every possible state or input combination was tested. In particular, the desktop performance instrumentation was not repeated on mobile.

## Final check commands

All passed:

- `pnpm check`
- `pnpm lint`
- `pnpm test` — 55 tests in 8 files
- `pnpm exec tsc --noEmit --noUnusedLocals --noUnusedParameters`
- `pnpm exec oxfmt --check <changed TypeScript/TSX/JSON files>`
- `git diff --check`
- `TODO_LOCAL_DEV=1 pnpm build`
- `pnpm test:production-auth`
- `pnpm test:browser` — full aggregate run, including responsive workflows
- `SCHEDULE_ONLY=1 pnpm test:browser`
- `pnpm test:startup`
- `pnpm test:week`
- `pnpm test:links`
- `pnpm test:attachments`
- `pnpm test:pwa`
- `pnpm test:performance` — local development instrumentation
- `pnpm test:local`
- `pnpm test:local-features`
- `pnpm test:keyboard`

The production browser commands used `BROWSER_BASE_URL=http://127.0.0.1:4173`; the local integration/performance commands used port 3000. All browser commands used `BROWSER_EXECUTABLE_PATH=/usr/bin/chromium`. The final failed-check count is zero; the earlier failures and fixes are documented above. Unrun scope is listed separately rather than counted as passing.

## Reproduction and evidence

See README for `dev:local` and production-guard setup. Browser commands accept `BROWSER_EXECUTABLE_PATH=/usr/bin/chromium` and `BROWSER_BASE_URL`.

Screenshots are generated under `outputs/editor-browser/`, `outputs/startup-browser/`, `outputs/local-dev/` and `.impeccable/review/`; they are intentionally ignored by Git. Final command logs are retained in `outputs/verification/` in the cloud checkout. No production deployment was performed.
