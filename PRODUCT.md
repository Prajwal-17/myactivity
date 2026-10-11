# ToDo

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React, TypeScript, Vinext, Cloudflare Workers and D1, Better Auth with Google OAuth, Tailwind CSS, TanStack Query, Zustand, Radix-based shadcn/ui components, and Motion. The original Bun/Hono/SQLite backend has been replaced by Vinext route handlers and D1.

## Users

A developer managing personal work and life tasks.

## Product Purpose

Capture tasks quickly, organize and reorder them by project, check subtasks inline, plan meaningful intentions in a monthly/weekly journal, compare them with recorded evidence in saved reviews, schedule work when needed, and finish it from a list or board.

## Capabilities and Constraints

Google OAuth for a fixed allowlist of verified accounts, with each account's data isolated. Optional task dates and times use India time, with Today and an Upcoming week strip. Calendar Journal provides a monthly calendar and focus, weekly draft intentions, dated plan notes, actual progress and accomplishment records, and frozen weekly/monthly review revisions. Achieving an intention and carrying unfinished work are explicit actions; completed plan notes do not automatically achieve intentions. Curiosity keeps unscheduled questions for deliberate exploration. Selected task completions can be copied into the journal once, retaining their labels and actual dates. Each week also retains its earlier Markdown plan and review. Private files attach to tasks. No task priorities or reminders. Minimal cost and UI.

## Brand Commitments

ToDo uses its own direct task organization and restrained interaction language. It supports premium light and dark themes, small purposeful accents, an OKLCH palette, and shadcn/ui for base components. The web palette follows T3 Code’s neutral graphite direction: white/gray light surfaces, charcoal dark surfaces, an theme-tuned lime (#94AD00 light / #A6BE18 dark) brand accent for actions, independent rich green checkboxes, and five readable chromatic project hues. Geist is the shared typeface. Appearance is a direct Light/Dark toggle, defaults to Dark, and persists across reloads and tabs. The browser extension retains its separate palette and saved Light/Dark setting. The web workspace has no Focus destination; the browser extension retains its existing Focus and Upcoming tabs. Task dragging and visible subtasks support direct list editing, cross-level moves, project moves, and page-level scrolling.

## Assumptions selected for this build

Name: ToDo. Someday, Today, and Upcoming are the smart lists. Today includes overdue tasks; Upcoming shows the Monday-to-Sunday week containing the selected date, with a selected-day list or seven date columns. Desktop list mode places seven day/date tabs in a vertical rail beside the selected-day heading and grouped task list, with a lime selection ground. Dropping a task onto a desktop rail day changes its date without opening that day. Desktop keeps week navigation in a compact title-row scrubber; mobile removes the scrubber and advances the day strip exactly one week per horizontal swipe before rendering that week's tasks. The seven-day navigation shows only day and date, without visible task counts or progress data. Today and the selected Upcoming day always group their list into quiet project sections without disabling drag and drop. Each grouped section uses a small project label with its task and subtask hierarchy directly below. The Week heading opens a top-level plan and retrospective for that Monday-starting week; both use a single editable text surface with an icon toggle for the rendered Markdown preview. Archived projects are excluded from date views. New tasks default to Someday even when captured from a project; Today and Upcoming capture prefill the relevant date. A single page-options menu switches between List and Kanban and can hide completed task and subtask rows without changing their stored state. When visible, completed tasks stay inline at their saved position instead of moving into a separate history section. Projects support archive, restore, deletion that returns tasks to Someday, and random selection from the available project colors. Tasks support notes, sortable subtasks, project moves, duplication, optional scheduling, private file attachments, and To do / Done status in project boards. Compact inline completion timestamps and keyboard shortcuts support the core workflow. D1 stores resource and weekly-note rows; R2 stores attachment bytes. No paid third-party service is required.

Task and subtask titles support multiple pasted HTTP(S) links or custom-labeled links. Links appear as compact chips, wrap on narrow screens, open in a new tab, and show the full URL in the original tooltip on hover or keyboard focus. A single copy button stays in each chip, outside the tooltip. The task editor provides separate label controls for each main-task or subtask link. Inline subtasks use a single-line preview on desktop and mobile. Long titles truncate with a trailing ellipsis, and link-bearing titles show trailing dots. Clicking the subtask title or pressing Enter expands the full text and link chips in place; clicking again collapses it. Space retains keyboard reordering.

## Product Principles

Fast capture. Clear task ownership. Low visual noise. Personal data persists. Keyboard and mobile access.

Keyboard shortcuts use Alt+N to add a task, H to show or hide completed tasks, and Ctrl+B to toggle the desktop sidebar. With a task focused, Up/Down moves between visible tasks and Enter opens the focused task. On Week, Left/Right changes the selected date; Up/Down also changes it when a desktop day-rail tab is focused. Alt+/ opens the shortcut guide.

The workspace dropdown and breadcrumb bar are removed. Desktop navigation uses a non-scrolling collapsible sidebar, with paginated projects and signed-in email at the bottom. Mobile opens to Upcoming and uses bottom navigation for Calendar, Someday, Week, Projects, and Profile, plus a project drawer and a header Account button for email and sign out, with no mobile sidebar. Compact task rows share rounded-square completion controls, left-side disclosure, and supporting date and project labels on the right on desktop and below the task name on mobile.

Component styling uses Tailwind utilities. Global CSS is limited to semantic tokens, shared base/component rules, and keyframes. TanStack Query manages server reads; Zustand holds optimistic workspace state, and WorkspaceSync queues sparse resource writes. Independent resources save concurrently while related edits retain their order. A failed write preserves successful and unrelated changes and exposes Retry for the unsaved change. Each task or project editor disables only its own submitted fields during its save; the task editor waits for saving to finish before dismissal; other workspace actions remain usable. A live saving indicator reports pending changes, sign out waits for saves to finish, and navigation away warns while saves or journal drafts are pending.

Primary task creation and editing use the same borderless detail workspace, with one writing column and an inline scheduling row in a compact desktop dialog. On mobile, the editor opens as an expandable bottom drawer: the handle gesture or an accessible expand control switches it to full screen. One central content scroll region contains long notes, subtasks, attachments, and planning controls while actions remain pinned. Save or Create stays in one fixed footer on both screen sizes; Duplicate and Delete live in the task actions menu. Project selection uses a scrollable list in the editor and task actions. Existing calendar, 12-hour time, completion, dragging, archive, attachment, Undo, and keyboard workflows remain in place.

Calendar Journal is a separate destination: `/` continues to open the task Week. The month grid selects a day with separate Plan and Recorded writing, and opens a complete week with an intention margin. Set intentions preserves the original wording; subsequent additions are labeled Added later. Progress and accomplishments remain distinct, and achievement creates explicit evidence that Undo withdraws atomically. Same-week date moves retain the original date; chosen carries create linked successors without moving completed evidence. Undated intentions belong to their Monday's month, planned notes to their original date's month, and records to the actual date's month.

Reviews pair originals with actual work and three reflection fields. Draft reviews allow unfinished writing; closing requires committing or discarding draft intentions and explicitly carrying or letting go of unfinished work. A saved review freezes its writing and decisions. Corrections produce a New changes since review prompt and an explicit new revision, preserving older versions even after source task/question deletion. Curiosity supports capture, edit, archive/restore, and repeated deliberate reuse as a new intention without changing the source question.
