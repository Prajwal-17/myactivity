# ToDo

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React, TypeScript, Vinext, Cloudflare Workers and D1, Better Auth with Google OAuth, Tailwind CSS, TanStack Query, Zustand, Radix-based shadcn/ui components, and Motion. The original Bun/Hono/SQLite backend has been replaced by Vinext route handlers and D1.

## Users

A developer managing personal work and life tasks.

## Product Purpose

Capture tasks quickly, organize and reorder them by project, check subtasks inline, plan spatially across dates or weeks, compare intentions with actual work, and finish tasks from a list or board.

## Capabilities and Constraints

Google OAuth for a fixed allowlist of verified accounts, with each account's data isolated. Optional task dates and times use India time, with Today and an Upcoming week strip. Each week can store a Markdown plan and review. Calendar provides month/week planning boxes, whole-week outcomes, monthly focus, independent actual completion dates, and saved review revisions. Curiosity questions become calendar intentions only through explicit exploration. Private files attach to tasks. No task priorities, reminders, hourly calendar, or automatic rescheduling. Minimal cost and UI.

## Brand Commitments

ToDo uses its own direct task organization and restrained interaction language. It supports premium light and dark themes, small purposeful accents, an OKLCH palette, and shadcn/ui for base components. The web palette follows T3 Code’s neutral graphite direction: white/gray light surfaces, charcoal dark surfaces, an theme-tuned lime (#94AD00 light / #A6BE18 dark) brand accent for actions, independent rich green checkboxes, and five readable chromatic project hues. Geist is the shared typeface. Appearance is a direct Light/Dark toggle, defaults to Dark, and persists across reloads and tabs. The browser extension retains its separate palette and saved Light/Dark setting. The web workspace has no Focus destination; the browser extension retains its existing Focus and Upcoming tabs. Task dragging and visible subtasks support direct list editing, cross-level moves, project moves, and page-level scrolling.

## Assumptions selected for this build

Name: ToDo. Someday, Today, and Upcoming are the smart lists. Today includes overdue tasks; Upcoming shows the Monday-to-Sunday week containing the selected date, with a selected-day list or seven date columns. Desktop list mode places seven day/date tabs in a vertical rail beside the selected-day heading and grouped task list, with a lime selection ground. Dropping a task onto a desktop rail day changes its date without opening that day. Desktop keeps week navigation in a compact title-row scrubber; mobile removes the scrubber and advances the day strip exactly one week per horizontal swipe before rendering that week's tasks. The seven-day navigation shows only day and date, without visible task counts or progress data. Today and the selected Upcoming day always group their list into quiet project sections without disabling drag and drop. Each grouped section uses a small project label with its task and subtask hierarchy directly below. The Week heading opens a top-level plan and retrospective for that Monday-starting week; both use a single editable text surface with an icon toggle for the rendered Markdown preview. Archived projects are excluded from date views. New tasks default to Someday even when captured from a project; Today and Upcoming capture prefill the relevant date. A single page-options menu switches between List and Kanban and can hide completed task and subtask rows without changing their stored state. When visible, completed tasks stay inline at their saved position instead of moving into a separate history section. Projects support archive, restore, deletion that returns tasks to Someday, and random selection from the available project colors. Tasks support notes, sortable subtasks, project moves, duplication, optional scheduling, private file attachments, and To do / Done status in project boards. Compact inline completion timestamps and keyboard shortcuts support the core workflow. D1 stores resource and weekly-note rows; R2 stores attachment bytes. No paid third-party service is required.

Task and subtask titles support multiple pasted HTTP(S) links or custom-labeled links. Links appear as compact chips, wrap on narrow screens, open in a new tab, and show the full URL in the original tooltip on hover or keyboard focus. A single copy button stays in each chip, outside the tooltip. The task editor provides separate label controls for each main-task or subtask link. Inline subtasks use a single-line preview on desktop and mobile. Long titles truncate with a trailing ellipsis, and link-bearing titles show trailing dots. Clicking the subtask title or pressing Enter expands the full text and link chips in place; clicking again collapses it. Space retains keyboard reordering.

## Product Principles

Fast capture. Clear task ownership. Low visual noise. Personal data persists. Keyboard and mobile access.

Keyboard shortcuts use Alt+N to add a task, H to show or hide completed tasks, and Ctrl+B to toggle the desktop sidebar. With a task focused, Up/Down moves between visible tasks and Enter opens the focused task. On Week, Left/Right changes the selected date; Up/Down also changes it when a desktop day-rail tab is focused. Alt+/ opens the shortcut guide.

The workspace dropdown and breadcrumb bar are removed. Desktop navigation uses a non-scrolling collapsible sidebar, with Calendar and Curiosity before Week, paginated projects, and signed-in email at the bottom. Mobile opens to Upcoming and uses bottom navigation for Someday, Calendar, Week, Projects, and Profile, with Curiosity reachable from Calendar and no mobile sidebar. Compact task rows share rounded-square completion controls, left-side disclosure, and supporting date and project labels on the right on desktop and below the task name on mobile.

Calendar stores semantic inclusive ranges, never pixel positions. A title creates work on selected dates or an outcome on selected whole weeks; either meaning can use either anchor. Original title/range remains recorded, while moving a start across weeks closes the source and creates one linked successor. Supporting work shifts only when selected, and resolves independently. Actual completion appears once on its recorded date. Reviews open as stable snapshots; explicit editing and saving creates a new revision. Unplanned accomplishments and selected completed tasks can be included without altering task records. Ended unfinished intentions require an explicit Move or Drop to close a weekly review; continuing spans and monthly rollups do not trigger carryover. Questions can be edited, archived, restored, and deliberately explored more than once.

Component styling uses Tailwind utilities. Global CSS is limited to semantic tokens, shared base/component rules, and keyframes. TanStack Query manages server reads; Zustand holds optimistic workspace state, and WorkspaceSync queues sparse resource writes. Independent resources save concurrently while related edits retain their order. A failed write preserves successful and unrelated changes and exposes Retry for the unsaved change. Each task or project editor disables only its own submitted fields during its save; the task editor waits for saving to finish before dismissal; other workspace actions remain usable. A live saving indicator reports pending changes, sign out waits for saves to finish, and navigation away warns while saves are pending.

Primary task creation and editing use the same borderless detail workspace, with one writing column and an inline scheduling row in a compact desktop dialog. On mobile, the editor opens as an expandable bottom drawer: the handle gesture or an accessible expand control switches it to full screen. One central content scroll region contains long notes, subtasks, attachments, and planning controls while actions remain pinned. Save or Create stays in one fixed footer on both screen sizes; Duplicate and Delete live in the task actions menu. Project selection uses a scrollable list in the editor and task actions. Existing calendar, 12-hour time, completion, dragging, archive, attachment, Undo, and keyboard workflows remain in place.
