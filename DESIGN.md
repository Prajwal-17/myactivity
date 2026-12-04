# MyActivity web design

MyActivity is a personal planner for capturing tasks, deciding when to do them,
and organizing related work into projects. The task list is the main surface.
Keep it easy to scan and leave room for the work itself.

## Product and daily use

Start in Today. The main workflows are capturing a task, placing it in a list
or project, setting a date when it has one, and completing it. Keep these
actions close to the task and usable in place. Give the task title and its
completion checkbox the clearest positions in the row. Put occasional
operations such as duplication in the task's actions menu.

| View      | What it is for                                                              |
| --------- | --------------------------------------------------------------------------- |
| Inbox     | Capture undated tasks before deciding where they belong.                    |
| Today     | Work through tasks due today and unfinished overdue work.                   |
| Upcoming  | See upcoming work in date order and move between weeks.                     |
| Anytime   | Keep open, undated work explicitly assigned to Anytime.                     |
| Someday   | Set aside open, undated work explicitly assigned to Someday.                |
| Project   | Keep related work together. New tasks start in that project without a date. |
| All tasks | Find tasks across lists and projects, including completed work.             |
| Logbook   | Review completed work and reopen tasks when needed.                         |
| Trash     | Recover deleted tasks or remove them permanently.                           |

Project membership and scheduling are independent. An undated project task
stays in its project. Setting a date can also make it appear in Today or
Upcoming. Choosing a list in the Move menu explicitly changes its destination.
Use the shared list and date rules so navigation counts, rendered rows, and
filtered API results agree.

## Scope and visual references

- Treat a targeted fix as a change to the named behavior or detail. Keep the
  existing composition, control order, visible copy, icon weight and scale, hit
  areas, spacing, alignment, and surfaces outside that detail. A request to add
  attachment support, for example, uses the existing paperclip and attachment
  area.
- Use a supplied target screenshot as the visual reference for its specific
  view and state. Compare the placement, proportions, colors, text, and
  surfaces. A screenshot showing a defect identifies the detail to correct.
  Use the surrounding UI and its existing responsive rules for the rest of the
  view.
- Match the example's level of emphasis. A text disclosure stays lightweight.
  A compact icon toolbar stays compact. Add visible UI only when it gives the
  user a required action, decision, or piece of information.

## Visual language

- **Typography.** Use Inter Variable and sentence case. Give the page title a clear
  lead, keep task titles readable at 16px, and use smaller, muted text for dates,
  counts, and project names. Let long task titles wrap.
- **Surfaces.** Use warm off-white in light mode and graphite in dark mode.
  Default to dark and persist the user's explicit light or dark choice.
  Keep task rows flat, with a quiet hover and a visible focus state. Use spacing
  to group related content. Reserve separators for boundaries people need to
  distinguish, and elevation for existing surfaces such as the composer,
  menus, and dialogs.
- **Corners.** Use the shared radii for compact controls, fields and buttons,
  popovers, and panels. For inset controls and selection highlights, subtract
  the inset from the enclosing radius so the corners share a center. Include
  the border width when measuring the inset. Round the exposed edges of sheets.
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

## Buttons, labels, and feedback

| Control                     | When to use it                                                                                                                                                                                                  |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Filled button               | The main, explicit action in a dialog or form. Use a short verb that describes the outcome.                                                                                                                     |
| Secondary or outline button | A meaningful alternative alongside a primary action, such as keeping a project in a deletion dialog.                                                                                                            |
| Ghost button                | An existing toolbar or menu trigger that benefits from a visible hover or pressed state.                                                                                                                        |
| Plain icon button           | A familiar, frequent action in a compact space, such as attaching a file or opening the checklist. Keep the established icon and control size. Give it an accessible name and keep its tooltip where available. |
| Plain text button           | An inline action whose text supplies the meaning, such as a count of logged items. Keep the workspace surface visible through it, with a visible keyboard focus state.                                          |
| Link                        | Navigation to another destination. Give the link a meaningful destination label.                                                                                                                                |
| Menu item                   | A secondary action with several peers. Give each item a clear action or destination name.                                                                                                                       |
| Checkbox                    | A task's completion state or an explicit selection state. Keep it independent from the control that opens the task.                                                                                             |

- Use a visible label where the action is ambiguous without it, or where it
  communicates a meaningful destination, state, or count. Use an accessible
  name and tooltip for established icon-only controls. A field label, caption,
  or instruction should help the user act or interpret the result.
- Keep decorative icons non-interactive. Reserve button styling for actionable
  controls. Let read-only counts and status values appear as text unless they
  also disclose or navigate to useful content.
- Disclose details inline when they belong to the current task. Use a popover
  or menu for short anchored choices. Use a dialog when focus or an irreversible
  decision needs protection.
- Show progress on the action that initiated slow work, including clipboard copy
  with images. Preserve the action's position while it is busy. Give failures
  a clear reason and, when available, a retry action.
- Apply the destination as soon as the user chooses it in the selection bar's
  Move menu. Send a deleted task to Trash directly and offer Undo. Reserve
  confirmations for irreversible actions such as permanent deletion or
  emptying Trash.

## Workspace

- Use the centered `workspace-column` for the heading and content.
  Desktop uses a collapsible side rail and a floating bottom action bar with
  labeled Add task and Quick Find controls. At 760px and below, use bottom
  navigation and quick capture, with space for the safe area and last row.
  Keep the compact heading and actions reachable as content scrolls.
  Use Ctrl+B to collapse or reopen the desktop sidebar.
- Keep the row checkbox separate from the title action. Show notes, subtasks,
  attachments, and dates as compact indicators. Use indentation and disclosure
  to show hierarchy. Keep secondary actions in the row menu and give bulk
  selection its own visible state and action bar.
- Focus a task on click and open its editor with Enter, double-click, or the
  row menu. Delete moves focused or selected tasks to Trash. Shift+Delete
  opens a confirmation for permanent deletion.
- Let the bottom bar follow the current view and selection. Show capture where
  the view accepts tasks. Show Move and Delete when an open task or applicable
  selection gives them a target. Use the destination picker for Move and Quick
  Find for navigation. Quick Find includes lists and projects.

## Task composer

- Open the composer in place, aligned to the task row. Keep the checkbox and
  title together on the first line, then notes. Reveal checklist and attachment
  content under the notes and above the compact toolbar.
- Keep a selected date on the left and the checklist and paperclip icons on
  the right of the toolbar. Keep the existing project name and destination menu
  on its own line at the lower right. Leave the toolbar on the composer surface,
  with no rule above it. The checklist and paperclip use 16px icons in 28px
  square controls on desktop and 36px square controls on narrow layouts.
- Put the calendar icon beside the right-hand tools for a project task with no
  date. Show the date when one is set. Keep existing list labels and semantic colors where the
  task belongs to Inbox, Anytime, or Someday.
- Use the checklist icon to open the inline checklist and the paperclip to
  open the file picker. Accept supported images and documents from the
  clipboard while a composer is open. Show pending and saved files in the
  existing attachment area. Keep both controls available in new and existing
  tasks.
- Store rich notes as Markdown. Preserve Enter to submit from the title,
  Cmd/Ctrl+Enter to save, Escape to close, and outside-click save for a valid
  draft. Menus and popovers opened from the composer belong to the interaction.

## Project editing and history

- Edit project names and descriptions in the heading. Keep the text aligned
  across placeholder, focus, and saved states. Autosave changes and give save
  failures a retry action. The heading needs no Create, Save, or Cancel buttons.
- Use Add heading in the page options to organize open project tasks. Keep
  ungrouped tasks first, then headings in their saved order. Edit heading names
  inline. Moving a task between headings preserves its schedule and checklist.
  Deleting a heading keeps its tasks in the project.
- Put the project's completed work below its open tasks, with the newest
  completions first. Keep it collapsed initially. Use plain `Show 3 logged
items` text as the disclosure, with the actual count and correct plural. The
  workspace surface continues behind it. Keep the count free of a chevron,
  divider, outline, or filled hover treatment.
- For a project with only completed tasks, show the disclosure on its own in
  the task area. Expanding it reveals the project's completed rows in place,
  with their completion dates and existing row actions.

## Interaction and verification

- Apply accepted edits locally and keep the workspace usable while sync is
  pending. When sync fails, explain that queued changes are saved on the device
  and offer Retry.
- Make row actions available by keyboard and touch as well as pointer. Label
  icon-only controls, preserve focus when an editor or menu closes, and keep
  focus and selection visible in forced-colors mode. Use the existing drop cues
  for ordering, nesting, or moving a task, with keyboard reordering and live
  announcements.

Use the development-only `/dev/components` route to check primitives in both
themes. Check the affected workspace flow at desktop and narrow widths. Compare
the before-and-after view or supplied target in the same state. Inspect visible
copy, icon and button dimensions, spacing, backgrounds, and alignment as well as
function. For composer work, check draft and saved tasks with the relevant
panel open. For project history, check both a mixed project and a project with
only completed tasks. Include keyboard focus, long content, and applicable
loading, error, and empty states.
