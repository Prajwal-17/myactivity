# Rebuild ToDo around TickTick’s core task experience

## Summary

Replace the current planner on a new `codex/ticktick-rebuild` branch with a dark, closely matched TickTick-style application for personal use.

Desktop will reproduce TickTick’s panel layout, density, task rows, menus, date controls, and interaction patterns. Mobile will use the same visual language with touch-friendly navigation and full-screen task details.

Retain the existing high-level stack: React, TypeScript, Vinext, Tailwind, Motion, Zustand, dnd-kit, Better Auth, Drizzle, Cloudflare Workers, D1, and private R2 images. Existing application data does not need migration.

## Product and interaction specification

### Navigation and organization

- Open **Today** by default, with separate groups for earlier unfinished tasks and today’s tasks.
- Include **All, Today, Next 7 Days, Inbox, Calendar, Completed, and Trash**.
- Support custom lists and list sections: creation, renaming, reordering, moving, collapsing, and deletion.
- Lists support colors/icons, duplication, archive/unarchive, and a completed-task visibility toggle.
- Support manual ordering and sorting by scheduled date, title, or creation date. Smart views group tasks by date or list.
- Keep exactly **List, Week, and 3-day** viewing modes. A month grid remains available inside the date picker; it is not an application view.

### Tasks and descriptions

- Support quick creation, title editing, autosaved details, duplication, moving between lists/sections, completion/reopening, “Won’t Do,” deletion, restoration, and Undo.
- Enter creates a task; typed date phrases remain literal title text. Scheduling uses explicit controls.
- Include desktop multiselect and bulk scheduling, moving, completion, and deletion.
- Provide internal task links that reopen the selected task after authentication.
- Task rows show the title, relevant date/list metadata, attachment/description indicators, and real-subtask progress. **Description text and checklist points appear only inside the opened task.**
- Use a rich-text description editor supporting paragraphs, headings, bold/italic/strikethrough, links, bullets, numbered lists, checkboxes, and code.
- Description checkboxes remain document content: they never create task records, contribute to task/subtask counts, or automatically complete the task.
- Retain image attachment, mobile photo selection, compression, thumbnails, and the image viewer.

### True subtasks

- Allow exactly one level of subtasks, with their own title, description, images, completion state, and optional scheduled date/time.
- Support adding, reordering, reparenting, converting a task into a subtask, and promoting a subtask into a task.
- Children inherit their parent’s list and section. Moving a parent between lists moves its children.
- Scheduled subtasks appear in the relevant date views with parent context; each task is counted once per view.
- Completing a parent completes its unfinished subtasks in one operation. Undo restores the affected states.
- Completing every subtask does not automatically complete the parent.
- Reopening a parent does not silently reopen independently completed children.
- Moving a parent’s scheduled date leaves its children’s explicit dates unchanged.

### Scheduling and recurrence

- Store an optional planned date and optional time; a time requires a date. No deadline, end time, duration, or reminder fields.
- Week and 3-day calendars provide date-only lanes, an hourly grid, Today navigation, previous/next navigation, and an unscheduled-task panel.
- Timed tasks use compact markers positioned at their start time. They have no duration or resize handles; overlapping markers remain individually accessible.
- Dragging onto a day schedules its date; dragging onto the time grid schedules date/time in 15-minute increments. Exact times remain editable in the picker.
- Include daily, weekdays, weekly, monthly, yearly, custom intervals, selected weekdays, monthly date/ordinal rules, and end-by-date/count.
- Support repeating from the scheduled date or from completion.
- Scheduled recurrence supports editing/deleting one occurrence, this-and-future occurrences, or the whole series. Preserve completed history and explicit exceptions.
- Completion-based recurrence generates the next occurrence only after completion. Scheduled recurrence projects occurrences into the displayed date range.
- Fresh occurrences reset subtask completion and description checkboxes. Subtask dates retain their relative offsets.
- A subtask may repeat independently under a nonrepeating parent; a repeating parent controls its children’s recurrence to prevent duplicate schedules.

### Drag and drop

- No visible drag-handle icons.
- Drag from noninteractive task-row space; exclude checkboxes, links, editors, and menu buttons.
- Support task ordering, list/section moves, scheduling, subtask ordering, and sidebar organization.
- Use touch long-press activation with movement tolerance so scrolling remains reliable.
- Provide keyboard drag controls and equivalent Move/Schedule menu actions.
- Manual reordering applies only in manual-sort mode; dropping into another date/list still performs that explicit move.

## Visual implementation and architecture

### Reference-led interface

Use the already authenticated [TickTick web app](https://ticktick.com/webapp/) as the desktop reference. List/task panels, calendar, context menus, and recurrence controls have been inspected; phone-width inspection showed that its web calendar needs adaptation.

Before building each surface, inspect its relevant reference states through computer use and record screenshots and interaction notes. Cover normal, selected, editing, empty, completed, menu-open, and error states. Use these references for visual comparison without altering the user’s TickTick tasks.

- **Desktop, ≥1200px:** narrow navigation rail, list sidebar, main task/calendar surface, and task detail pane.
- **Tablet, 768–1199px:** collapsible sidebar and overlaid detail pane.
- **Mobile, <768px:** Tasks/Calendar bottom navigation, list drawer, prominent add action, full-screen details, and bottom-sheet menus/date controls.
- Default mobile Calendar to 3-day; retain selectable Week with horizontal scrolling inside the calendar.
- Match TickTick’s dark surfaces, blue accents, separators, spacing, and typography. Keep the ToDo identity.
- Use consistent Lucide icons and restrained 120–180ms Motion transitions. Respect reduced motion, keyboard focus, safe areas, and touch target sizes.
- Preserve scroll position and focus when opening/closing details. Browser Back closes the current task or overlay predictably.

Use existing Base UI primitives for accessible menus/dialogs. Use Tiptap’s open-source editor and [task-list support](https://tiptap.dev/docs/editor/extensions/nodes/task-list) for description checkboxes. Build the limited calendar directly in React/CSS with dnd-kit; use `rrule` behind a shared, timezone-aware recurrence module.

### Data and API changes

Replace the week-bound task model with:

- Lists, sections, and ordered tasks.
- Tasks containing description JSON, parent relationship, planned date/time/timezone, status, position, revision, and timestamps.
- Recurrence series/templates and occurrence exceptions with stable identities.
- Image metadata, preferences, deletion tombstones, and mutation receipts.

Keep date-only values as local calendar dates. Timed schedules retain an IANA timezone. Default to Asia/Kolkata, Monday week start, and 24-hour time; expose those preferences in Settings. Recurrence follows calendar rules across month ends and leap years rather than overflowing invalid dates.

Replace the current task API contract with authenticated interfaces for task/organization CRUD, bulk operations, reordering, schedule changes, recurrence, trash/restore, preferences, and synchronization. Keep the existing Google authentication and private image-upload concepts.

Use revision checks and idempotent mutation IDs. Parent/child operations and recurrence completion must commit atomically using supported [D1 batch transactions](https://developers.cloudflare.com/d1/worker-api/d1-database/); revision conflicts must abort the whole operation.

### Offline and synchronization

- Rebuild IndexedDB storage around the new entities and a durable operation outbox.
- Persist edits locally before showing them as saved; synchronize after edits, reconnect, window focus, and periodic refresh while active.
- Keep an offline app shell and queued image uploads. Previously downloaded images remain available offline.
- Synchronize tabs through BroadcastChannel.
- Preserve conflicting local edits and show explicit keep-local/use-server resolution; never silently overwrite them.
- Keep optimistic rendering, sync/error indicators, retry, and sign-in recovery.
- Version the database, API, browser storage, and service-worker caches so the old app cannot replay obsolete mutations into the new schema.

## Delivery and verification

Implement in this order:

1. Create the new branch; record the reference screens and accepted feature checklist.
2. Replace the schema and API foundations while preserving owner-only authentication.
3. Build the desktop/mobile shell, organization, task details, descriptions, and subtasks.
4. Add calendar scheduling, recurrence, drag/drop, and bulk actions.
5. Complete offline synchronization, PWA behavior, and images.
6. Perform interaction and visual QA; remove obsolete planner modules, dependencies, extension/WebMCP code, documentation, and broken test commands.

Use a fresh local development database. For a later hosted rollout, provision a fresh D1 database and new image-storage prefix, then deploy the matched frontend/backend together. Retain the old branch/database until verification; no data migration or TickTick import is required.

Acceptance tests must cover:

- Task/list/section CRUD, sorting, bulk actions, archive, trash, restore, and Undo.
- Description formatting persistence and checklist isolation from task counts/progress.
- One-level nesting, promotion/reparenting, parent completion, and scheduled subtasks.
- Recurrence intervals, completion-based repeats, occurrence edits, end conditions, month ends, leap years, DST, and duplicate retries.
- Mouse, touch, and keyboard drag/drop without handles; normal touch scrolling and text editing.
- Offline reload, queued edits/images, interrupted synchronization, two-device conflicts, expired sessions, and cache-version changes.
- Owner-only API access, private image access, validation, and atomic failure recovery.
- Computer-use walkthroughs and screenshots at 360, 390, 768, 1024, and 1440px widths, including mobile keyboard and long-content states.
- Passing type checks, lint, focused unit/API tests, Playwright interaction tests, and production build.

## Explicit exclusions and defaults

Exclude search, tags, custom filters, habits, matrix, focus/Pomodoro, statistics/summary, standalone notes, month/year/day application views, deadlines, reminders, durations, priorities, location, comments, activities, sharing, printing, and pinning.

Also exclude Kanban/Gantt views, external calendar integrations, collaboration, AI features, subscriptions, natural-language date parsing, native mobile applications, browser extension, and WebMCP.

The result is one owner-only, dark responsive web/PWA application. Descriptions stay inside task details. Today is the initial screen. No legacy data compatibility is required.
