---
name: ToDo
description: A focused, dark-only workspace built with shadcn/ui.
colors:
  background: 'oklch(0.17 0.0048 60)'
  foreground: 'oklch(0.94 0.0048 60)'
  card: 'oklch(0.205 0.0054 60)'
  popover: 'oklch(0.225 0.0066 60)'
  primary: 'oklch(0.56 0.16 34)'
  primary-foreground: 'oklch(0.99 0.0012 60)'
  primary-hover: 'oklch(0.59 0.16 34)'
  primary-text: 'oklch(0.78 0.1 34)'
  primary-soft: 'oklch(0.255 0.035 34)'
  secondary: 'oklch(0.285 0.0072 60)'
  secondary-foreground: 'oklch(0.88 0.006 60)'
  muted: 'oklch(0.22 0.0054 60)'
  muted-foreground: 'oklch(0.7 0.0108 60)'
  subtle-foreground: 'oklch(0.66 0.0102 60)'
  accent: 'oklch(0.285 0.012 60)'
  accent-foreground: 'oklch(0.96 0.0048 60)'
  destructive: 'oklch(0.55 0.19 25)'
  destructive-foreground: 'oklch(0.78 0.13 25)'
  border: 'oklch(0.285 0.0072 60)'
  input: 'oklch(0.35 0.0102 60)'
  control-border: 'oklch(0.52 0.0102 60)'
  ring: 'oklch(0.72 0.12 34)'
  sidebar: 'oklch(0.145 0.0036 60)'
  sidebar-foreground: 'oklch(0.78 0.0084 60)'
  sidebar-border: 'oklch(0.25 0.0048 60)'
  project-violet: 'oklch(0.76 0.12 295)'
  project-blue: 'oklch(0.75 0.12 249)'
  project-green: 'oklch(0.76 0.12 165)'
  project-orange: 'oklch(0.79 0.13 70)'
  project-rose: 'oklch(0.76 0.13 355)'
typography:
  headline:
    fontFamily: '"Inter Variable", Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    fontSize: 26px
    fontWeight: 650
    lineHeight: 1.3
    letterSpacing: -0.7px
  body:
    fontFamily: '"Inter Variable", Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    fontSize: 16px
    fontWeight: 450
    lineHeight: 1.7
  label:
    fontSize: 12px
    fontWeight: 500
  metadata:
    fontSize: 10px
  helper:
    fontSize: 11px
  description:
    fontSize: 13px
  navigation:
    fontSize: 14px
  task-name:
    fontSize: 15px
  brand-sidebar:
    fontSize: 21px
  dialog-title:
    fontSize: 16px
  empty-title:
    fontSize: 17px
  task-title-mobile:
    fontSize: 24px
  task-title:
    fontSize: 27px
  brand-small:
    fontSize: 24px
  headline-mobile:
    fontSize: 25px
  preview-compact:
    fontSize: 27px
  brand:
    fontSize: 29px
  auth-title:
    fontSize: 30px
  auth-title-mobile:
    fontSize: 31px
  preview-title:
    fontSize: 32px
rounded:
  mark: 3px
  keyboard: 4px
  counter: 5px
  nav: 7px
  control: 8px
  field-group: 10px
  preview: 12px
  empty-icon: 17px
  circle: 50%
  panel: 9px
  dialog: 13px
spacing:
  compact: 8px
  row: 16px
  panel: 24px
  page: 40px
components:
  button-primary:
    backgroundColor: '{colors.primary}'
    textColor: '{colors.primary-foreground}'
    rounded: '{rounded.control}'
    height: 36px
  input:
    backgroundColor: '{colors.background}'
    textColor: '{colors.foreground}'
    rounded: '{rounded.control}'
    height: 40px
  nav-selected:
    backgroundColor: '{colors.primary-soft}'
    textColor: '{colors.primary-text}'
    padding: 8px 13px
  project-tag:
    textColor: '{colors.project-violet}'
  dialog:
    backgroundColor: '{colors.popover}'
    textColor: '{colors.foreground}'
    rounded: '{rounded.dialog}'
  completion:
    backgroundColor: '{colors.primary}'
    textColor: '{colors.primary-foreground}'
    size: 18px
---

# Design System: ToDo

## Overview

**Creative North Star: "A Quiet Workspace"**

ToDo is dark-only by explicit user direction. Graphite surfaces, near-white task text, and a warm coral accent create a focused task interface with its own navigation and command language. Optional scheduling and list/board views extend this operational workspace without changing its identity.

The foundation is installed shadcn/ui registry components using Radix primitives, now hosted inside Vinext. Components are owned in `src/components/ui`; application-specific compositions sit one directory above. Customize semantic tokens and component variants rather than recreating native controls throughout the application. Style compositions with Tailwind utilities; global CSS holds tokens, shared base rules, and keyframes.

## Colors

All authored palette values are OKLCH. The frontmatter is extracted from `src/app/globals.css`. Background/foreground pairs follow shadcn's semantic token convention.

- Graphite background and a slightly darker sidebar define the working surfaces.
- Card and popover surfaces become incrementally lighter, preserving depth without decorative gradients.
- Primary coral is reserved for the main action and completed checkboxes. The lighter primary text token identifies selection, links, and keyboard rings.
- Muted foreground retains readable contrast. The control-border token provides a stronger outline for small checkboxes.
- Violet, blue, green, orange, and rose identify projects; they convey no urgency.
- Destructive red is reserved for deletion and errors.

The root and `.dark` selectors share the same values, `color-scheme` is dark, and `index.html` has the dark class before first paint. There is no theme switch, system-theme inheritance, or light palette. Sonner is also fixed to dark.

## Typography

Self-hosted Inter Variable serves the workspace with `font-display: swap` and system fallback. Desktop workspace titles are 26px/650, task names 15px/450, and task metadata 12px. Mobile titles use 25px and task names 15px. Form controls use 16px on mobile to avoid browser zoom. Long task names wrap; descriptions use a small icon that opens the editor. Counts use tabular numerals.

## Layout

The desktop sidebar is normally 232px, adapting to 220px on narrower desktops and 264px on wide screens, with a consistent 64px collapsible icon rail. Collapse and layout choices are temporary UI state. The sidebar never scrolls: a ResizeObserver sizes project pages to the available height. Brand, capture, search, Someday, Today, Upcoming, and active/archived projects form its hierarchy. A single account control opens email and Sign out. Save failures appear as an error toast. There is no workspace menu or breadcrumb toolbar.

The main page starts directly with its title and list/board toggle. Lists use a maximum width of 960px; project boards cap at 1240px, while the Upcoming date board can expand to 1400px. Desktop content starts with 32px top and 40px horizontal padding, with 20px top padding on mobile and horizontal breakpoint adjustments. Compact task rows retain left-side expanders and circular completion controls, wrapping titles aligned with their completion controls, and a single horizontal metadata line for date/time and project on desktop. Metadata stacks within a narrow right-aligned column on mobile.

Upcoming uses a compact toolbar: its month heading opens the date picker, with Today and week arrows opposite. A Monday-to-Sunday strip selects a day and marks dates that have open tasks. List mode shows the selected day's tasks; board mode shows seven horizontally scrollable date columns for that week, each with an inline Add task action. Completed tasks leave the date board. Project boards use To do and Done columns.

At 760px and below, the sidebar is absent. A fixed five-item bottom navigation exposes Someday, Today, Upcoming, Search, and Projects; a floating capture button sits above it. Projects open in a dialog. Upcoming opens by default on mobile. The content reserves bottom space for navigation, and board columns scroll horizontally with snap alignment. Inputs use 16px text on mobile. Parent and child completion controls share the same circular styling. Inline children expand into the page flow without independent scrolling. List completion history is collapsed by default, searchable, and paginated at 20 tasks; board columns reveal additional cards in batches of 20.

Task creation and editing share one focused workspace. On desktop, the writing area and checklist sit beside a narrow planning rail so a normal task fits without scrolling. Task name and notes are borderless, content-sized writing surfaces rather than boxed fields. Subtasks form a quiet, unruled checklist with inline progress, editing, reordering, completion, deletion, and capture. On mobile, this workspace opens as an 82% bottom drawer with a safe-area-aware header and pinned actions. Pulling its handle upward expands it to full screen; the expand control provides the same action for keyboard users. Long content, attachments, or unusually large checklists use one central scroll region while the action footer remains pinned. Titles and notes grow with their content instead of creating nested scroll areas.

## Elevation & Depth

Task rows remain flat. Task dates show the day number and weekday, such as `17 Thu`, and add the abbreviated month only outside the current month. Tonal separation establishes the sidebar, main surface, card, and popover hierarchy. Menus, dialogs, and selects share a diffuse downward shadow: `0 16px 48px oklch(0 0 0 / 0.35)`. Their subtle borders separate adjacent dark surfaces. No glows, glass panels, or decorative gradients are used.

## Shapes

Controls generally have 8px corners, informational panels 9px, and dialogs 13px. Circular task completion is a skin on shadcn Checkbox; subtasks share the exact same circular Checkbox skin. Icons use Lucide. Project tags are inline text and hash icons, not pills.

## Components

- **Button, Input, Textarea, Label:** shared shadcn bases for all application actions and fields. Borderless task-title and quick-entry treatments still use Input.
- **Checkbox:** accessible checked semantics for tasks and subtasks. Completion draws the check before the row exits and exposes Undo. Reduced motion removes the pause and animation.
- **Project picker:** searchable Command choices in a focused dialog select an active project or Someday. Task actions expose Edit, Move to project, and Duplicate.
- **Collapsible:** parent chevrons expand or collapse directly visible children, without a separate subtask heading or progress count. Subtasks are visible and checkable directly in the list; the page or dialog handles scrolling.
- **Task dragging:** parent rows and inline subtasks share one dnd-kit context for mouse, touch, and keyboard. A 250ms touch hold preserves normal scrolling. A full-width coral line marks placement: between rows for sibling order and below the parent title for nesting. The line remains visible across the entire row without relationship labels. Subtasks can move between parents or become top-level tasks by dropping at the left edge of a task. A parent moved under another task becomes a subtask; its existing children flatten into the destination's one-level subtask list, while notes and scheduling remain attached to the moved task. Inline subtasks use page scrolling rather than an inner scroll area. The edit dialog scrolls as one surface. Sidebar project and Someday targets accept task drops. Manual ordering persists; alphabetical list sorting disables reordering. Board drops change task status and completion.
- **Dialog and AlertDialog:** focused editing versus destructive confirmation. AppDialog and ConfirmDialog compose the shared primitives. Titles, descriptions, focus handling, and Escape behavior belong to those primitives. The task editor uses a wide two-zone desktop dialog and an expandable mobile bottom drawer; quick inline capture remains compact.
- **DropdownMenu:** manual/alphabetical ordering and project edit, archive/restore, and delete actions. Project color selection includes a Random action.
- **Task attachments:** Previewable images render as an image-first gallery with filename, type, and size in a separate metadata line. Documents remain compact ruled rows. Download is immediate; deletion always uses a destructive confirmation. The empty state is only the Add files action.
- **Workspace shortcuts:** App commands use an original two-key `Alt` command layer, never bare single-letter shortcuts. Number keys 1–3 open Someday, Today, and Week; letter commands add, find, toggle the sidebar, or open the shortcut reference.
- **Scheduling fields:** DatePicker composes the official shadcn Calendar and Popover, with month/year dropdowns and an optional Remove date action. TimePicker composes shadcn Select controls for hours 1–12, minutes 00–59, AM/PM, and a Remove time action. Every user-facing task and completion time uses the 12-hour format; the task editor presents those controls behind one compact time action. There are no native date/time inputs. Capture from Today or Upcoming prefills its date.
- **Command:** search with Arrow keys and Enter selection, accessible options, and empty results.
- **Mobile navigation:** fixed bottom destinations and a Projects dialog replace the sidebar. A round Account button in the mobile page header opens email details and Sign out. Search is its own workspace screen with a back control, search field, and task results. The bottom navigation remains available, and the floating capture button is hidden while searching.
- **Badge and Kbd:** shared presentation primitives for counts and shortcuts.
- **Sonner:** bottom-right dark notifications paired with semantic tokens and visible undo actions.

Common transitions are 150–200ms and respect reduced motion. Keyboard focus uses a visible coral ring. Mobile controls retain meaningful touch areas. No raw interactive elements appear in app-level components; DOM primitives are localized to the registry layer.

## Do's and Don'ts

- Do keep the app dark before first paint and use OKLCH semantic tokens.
- Do compose installed shadcn primitives, preserving their keyboard and accessible semantics.
- Do use primary coral sparingly and preserve project color meanings.
- Do retain task workflows, readable secondary text, and reduced-motion behavior.
- Don't recreate selects, command palettes, dialogs, checkboxes, or mobile focus traps by hand.
- Don't add a light-mode toggle, priorities, reminders, or a monthly calendar without a new product decision.
- Do keep component layout and responsive styles in Tailwind utilities.
