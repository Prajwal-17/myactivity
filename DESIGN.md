# MyActivity web design

MyActivity is a personal planner for capturing tasks, deciding when to do them,
and organizing related work into projects. The task list is the main surface.
Keep it easy to scan and leave room for the work itself.

## Visual language

- **Type.** Use Inter Variable and sentence case. Give the page title a clear
  lead, keep task titles readable at 16px, and use smaller, muted text for dates,
  counts, and project names. Let long task titles wrap.
- **Surfaces.** Use warm off-white in light mode and graphite in dark mode.
  Default to dark and persist the user's explicit light or dark choice.
  Keep task rows flat, with a quiet hover and a visible focus state. Use subtle
  borders to separate regions and reserve elevation for surfaces such as the
  composer, menus, and dialogs.
- **Color.** Keep primary actions and ordinary controls neutral. List icons
  carry the same semantic colors in navigation and headings. Projects share
  one vivid blue marker with no color picker. Use green for ordinary
  completion, red for destructive actions and overdue deadlines, and soft blue
  to distinguish selection from completion. Logbook uses blue checks alongside
  completion dates.
- **Motion.** Use short transitions for control feedback and for revealing
  panels. When a row expands into an editor, keep the title visually anchored.
  Respect reduced motion in CSS and JavaScript.

[Web tokens](packages/shared/src/design-tokens/styles/tokens.css) define both
themes. [Global styles](apps/web/src/app/globals.css) expose the tokens through
Tailwind and define the workspace and row layout. Start with the existing
[UI primitives](apps/web/src/components/ui) for fields, buttons, menus, and
overlays. Use the [list icon map](apps/web/src/features/workspace/task-lists.ts)
for list identity.

## Workspace

- Use the centered `workspace-column` for the heading and content.
  Desktop uses a collapsible side rail and bottom action bar. At 760px and
  below, use bottom navigation and quick capture, with space for the safe area
  and last row. Keep the compact heading and actions reachable as content scrolls.
- Inbox holds new, undated tasks without a project. Today includes unfinished
  overdue work. Upcoming is a vertical list grouped by day. Anytime shows open
  undated tasks in projects and tasks explicitly moved to Anytime. Someday
  holds open tasks set aside without a project or date.
  Logbook records completion and Trash is for recovery. Use the shared list
  and date rules when changing what appears in a view.
- Keep the row checkbox separate from the title action. Show notes, subtasks,
  attachments, and dates as compact indicators. Use indentation and disclosure
  to show hierarchy. Keep secondary actions in the row menu and give bulk
  selection its own visible state and action bar.

## Editing and feedback

- Open tasks in place. Align the editor with the row it replaces and keep the
  title first. Reveal notes, subtasks, attachments, scheduling, and destination
  as needed. Store rich notes as Markdown. Preserve Enter to submit from the
  title, Cmd/Ctrl+Enter to save, Escape to close, and outside-click save for a
  valid draft. Menus and popovers opened from the editor are part of that
  interaction.
- Edit project names and descriptions in the heading. Keep the text aligned
  across placeholder, focus, and saved states. Autosave changes and give save
  failures a retry action. The heading needs no Create, Save, or Cancel buttons.
- Apply accepted edits locally and keep the workspace usable while sync is
  pending. When sync fails, explain that queued changes are saved on the device
  and offer Retry. Offer Undo when moving tasks to Trash and confirm permanent
  deletion.
- Make row actions available by keyboard and touch as well as pointer. Label
  icon-only controls, preserve focus when an editor or menu closes, and keep
  focus and selection visible in forced-colors mode. Use the existing drop cues
  for ordering, nesting, or moving a task, with keyboard reordering and live
  announcements.

Use the development-only `/dev/components` route to check primitives in both
themes. For workspace changes, also check the real view at desktop and narrow
widths, with keyboard focus and long content. Include disabled, empty, and error
states when the change affects them.
