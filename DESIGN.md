---
name: 'ToDo'
description: 'A focused task workspace with a lime brand accent and chromatic project hues on graphite surfaces.'
colors:
  background: '#f6f6f4'
  foreground: 'oklch(0.2739 0 0)'
  card: '#fafaf8'
  popover: '#fafaf8'
  primary: '#94ad00'
  primary-foreground: '#172000'
  primary-hover: '#859c00'
  primary-text: '#506000'
  primary-soft: '#f0f6cb'
  secondary: 'oklch(0.9587 0 0)'
  secondary-foreground: 'oklch(0.3301 0 0)'
  muted: 'oklch(0.9734 0 0)'
  muted-foreground: 'oklch(0.4997 0 0)'
  subtle-foreground: 'oklch(0.5208 0 0)'
  accent: 'oklch(0.9349 0 0)'
  border: 'oklch(0.9048 0 0)'
  input: 'oklch(0.6196 0 0)'
  control-border: 'oklch(0.5723 0 0)'
  ring: '#657500'
  sidebar: 'oklch(0.9647 0 0)'
  sidebar-foreground: 'oklch(0.3926 0 0)'
  sidebar-border: 'oklch(0.9079 0 0)'
  project-violet: 'oklch(0.52 0.19 302)'
  project-blue: 'oklch(0.547 0.13 252)'
  project-green: 'oklch(0.52 0.12 158)'
  project-orange: 'oklch(0.52 0.11 62)'
  project-rose: 'oklch(0.55 0.16 18)'
  success: 'oklch(0.52 0.12 158)'
  destructive: 'oklch(0.5551 0.1762 21.65)'
  destructive-foreground: 'oklch(0.4944 0.1686 22.3)'
dark-colors:
  background: 'oklch(0.1913 0 0)'
  foreground: 'oklch(0.9494 0 0)'
  card: 'oklch(0.2221 0 0)'
  popover: 'oklch(0.2435 0 0)'
  primary: '#a6be18'
  primary-foreground: '#172000'
  primary-hover: '#b3cb22'
  primary-text: '#a6be18'
  primary-soft: '#2c3400'
  secondary: 'oklch(0.2858 0 0)'
  secondary-foreground: 'oklch(0.8981 0 0)'
  muted: 'oklch(0.2359 0 0)'
  muted-foreground: 'oklch(0.7402 0 0)'
  subtle-foreground: 'oklch(0.7083 0 0)'
  accent: 'oklch(0.3103 0 0)'
  border: 'oklch(0.3222 0 0)'
  input: 'oklch(0.5723 0 0)'
  control-border: 'oklch(0.62 0 0)'
  ring: '#a6be18'
  sidebar: 'oklch(0.173 0 0)'
  sidebar-foreground: 'oklch(0.7942 0 0)'
  sidebar-border: 'oklch(0.2903 0 0)'
  project-violet: 'oklch(0.78 0.12 302)'
  project-blue: 'oklch(0.78 0.11 252)'
  project-green: 'oklch(0.78 0.12 158)'
  project-orange: 'oklch(0.78 0.1 65)'
  project-rose: 'oklch(0.78 0.12 18)'
  success: 'oklch(0.78 0.12 158)'
  destructive: 'oklch(0.5551 0.1762 21.65)'
  destructive-foreground: 'oklch(0.7827 0.1275 16.2)'
typography:
  headline:
    fontFamily: '"Geist Variable", Geist, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    fontSize: '26px'
    fontWeight: 650
    lineHeight: 1.3
    letterSpacing: '-0.7px'
  headline-mobile:
    fontSize: '25px'
    fontWeight: 650
    lineHeight: 1.3
    letterSpacing: '-0.7px'
  task-title:
    fontFamily: '"Geist Variable", Geist, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    fontSize: '27px'
    fontWeight: 650
    lineHeight: 1.25
    letterSpacing: '-0.7px'
  task-title-mobile:
    fontSize: '24px'
    fontWeight: 650
    lineHeight: 1.3
    letterSpacing: '-0.7px'
  title:
    fontSize: '18px'
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: '-0.35px'
  markdown-heading-1:
    fontSize: '20px'
    fontWeight: 620
    lineHeight: 1.4
    letterSpacing: '-0.02em'
  markdown-heading-2:
    fontSize: '18px'
    fontWeight: 620
    lineHeight: 1.4
    letterSpacing: '-0.02em'
  body:
    fontFamily: '"Geist Variable", Geist, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    fontSize: '16px'
    fontWeight: 400
    lineHeight: 1.5
  task-name:
    fontSize: '15px'
    fontWeight: 450
    lineHeight: '22px'
    letterSpacing: 'normal'
  action:
    fontSize: '14px'
    fontWeight: 500
    lineHeight: '20px'
  compact-body:
    fontSize: '14px'
    lineHeight: 1.5
  label:
    fontSize: '12px'
    fontWeight: 500
    lineHeight: 1.5
  metadata:
    fontSize: '12px'
  helper:
    fontSize: '11px'
  counter:
    fontSize: '10px'
rounded:
  keyboard: '4px'
  counter: '5px'
  date: '6px'
  nav: '7px'
  compact-control: '8px'
  control: '10px'
  panel: '12px'
  dialog: '16px'
  drawer: '18px'
  circle: '50%'
spacing:
  tight: '4px'
  compact: '8px'
  row: '16px'
  panel: '24px'
  editor: '28px'
  page: '40px'
components:
  button-primary:
    backgroundColor: '{colors.primary}'
    textColor: '{colors.primary-foreground}'
    typography: '{typography.action}'
    rounded: '{rounded.control}'
    padding: '8px 16px'
    height: '36px'
  button-primary-hover:
    backgroundColor: '{colors.primary-hover}'
    textColor: '{colors.primary-foreground}'
  button-secondary:
    backgroundColor: '{colors.secondary}'
    textColor: '{colors.secondary-foreground}'
    rounded: '{rounded.control}'
    padding: '8px 16px'
    height: '36px'
  button-outline:
    backgroundColor: 'color-mix(in oklch, var(--input) 30%, transparent)'
    textColor: '{colors.foreground}'
    rounded: '{rounded.control}'
    padding: '8px 16px'
    height: '36px'
  button-ghost:
    backgroundColor: 'transparent'
    textColor: '{colors.foreground}'
    rounded: '{rounded.control}'
    padding: '8px 16px'
    height: '36px'
  button-destructive:
    backgroundColor: '{colors.destructive}'
    textColor: '{colors.on-destructive}'
    rounded: '{rounded.control}'
    padding: '8px 16px'
    height: '36px'
  input:
    backgroundColor: '{colors.background}'
    textColor: '{colors.foreground}'
    typography: '{typography.compact-body}'
    rounded: '{rounded.control}'
    padding: '4px 12px'
    height: '40px'
  nav-selected:
    backgroundColor: '{colors.primary-soft}'
    textColor: '{colors.primary-text}'
    rounded: '{rounded.control}'
    padding: '8px 10px'
    height: '36px'
  project-tag:
    textColor: '{colors.project-violet}'
    typography: '{typography.metadata}'
  task-date:
    backgroundColor: '{colors.primary-soft}'
    textColor: '{colors.primary-text}'
    rounded: '{rounded.date}'
    padding: '0 6px'
  board-card:
    backgroundColor: '{colors.background}'
    textColor: '{colors.foreground}'
    rounded: '{rounded.compact-control}'
    padding: '2px 8px'
  dialog:
    backgroundColor: '{colors.popover}'
    textColor: '{colors.foreground}'
    rounded: '{rounded.dialog}'
  completion:
    backgroundColor: '{colors.primary}'
    textColor: '{colors.primary-foreground}'
    rounded: '{rounded.keyboard}'
    size: '18px'
---

# Design System: ToDo

## Overview

**Creative North Star: "Pale Platinum & Spectral Graphite"**

ToDo is a workspace for daily task capture, planning, and completion. Light mode uses off-white and soft gray; dark mode uses neutral graphite and layered charcoal. A saturated lime identifies primary actions, selection, scheduling, links, focus, and drop placement. Five chromatic hues label projects. Geist carries both themes. Flat task rows keep the work itself prominent; consistent editors, menus, and confirmation surfaces make actions predictable.

The reusable foundation is the owned shadcn/ui component library built on Radix. Application compositions use the same semantic tokens, Phosphor icons, and focus treatments. Desktop detail editing uses a writing area beside a planning rail; mobile uses an expandable drawer with reachable actions. This is a working interface, without physical textures or decorative imagery.

**Key Characteristics:**

- Pale platinum light surfaces and neutral graphite dark surfaces with readable contrasting text.
- Lime commit actions with lime selection and scheduling cues.
- Geist typography, flat rows, quiet borders, and consistent rounded controls.
- Shared editor headers and actions with one central content scroll region.
- Local save progress, independent workspace actions, and recoverable failures.

## Colors

The frontmatter preserves the light and dark OKLCH source values in `src/app/globals.css`. `:root` is light; `.dark` overrides the semantic roles for dark mode. Appearance is a direct Light/Dark toggle with Dark as the initial default. The saved preference survives reload and updates across tabs. An inline head script applies it before first paint. Theme changes are immediate, without a full-page color animation.

### Primary

- **Lime Action** (`primary`): the principal commit button; completion uses independent green tokens.
- **Action Ink** (`primary-foreground`): contrasting text and checks on the lime action surface.
- **Deep Action Hover** (`primary-hover`): a distinct darker (light theme) or brighter (dark theme) hover state for primary buttons.

### Secondary

- **Lime Ink** (`primary-text`): selected navigation, schedule labels, links, caret, and drag placement cues.
- **Lime Ground** (`primary-soft`): a restrained selection and schedule background. Capture uses a neutral control ground with a small accent icon.
- **Lime Focus** (`ring`): the visible keyboard-focus treatment for shared controls.

### Tertiary

- **Project Violet, Blue, Green, Lime, and Rose in the web app** (`project-*`): project identity in hash icons, labels, section headings, and project color selection. These colors do not encode priority.
- **Destructive Red** (`destructive`): explicit destructive action backgrounds and error borders.
- **Readable Destructive Text** (`destructive-foreground`): deletion labels and destructive menu actions on their matching theme surfaces.
- **Destructive Button Text** (`on-destructive`): the near-white label on a filled destructive button.

### Neutral

- **Platinum / Graphite Workspace** (`background`): the main working canvas and ordinary input background.
- **Quiet Sidebar** (`sidebar`): navigation and project-board column grounds.
- **Task Surface** (`card`): containers and the task editor's planning rail.
- **Floating Surface** (`popover`): dialogs, drawers, dropdown menus, selects, and popovers.
- **Soft Control Ground** (`secondary`, `muted`, `accent`): secondary actions, count surfaces, loading shapes, and hover states.
- **Primary Text** (`foreground`, `accent-foreground`): task titles and leading content.
- **Secondary Text** (`secondary-foreground`, `sidebar-foreground`): supporting control and navigation labels.
- **Muted and Subtle Text** (`muted-foreground`, `subtle-foreground`): readable help, metadata, and counts.
- **Quiet Dividers** (`border`, `sidebar-border`): row, section, and surface separation.
- **Field and Completion Outlines** (`input`, `control-border`): stronger outlines for editable fields and small completion controls.
- **Modal Scrim** (`overlay`): the shared dark overlay for dialogs, sheets, and confirmations.

**The Accent Restraint Rule.** A saturated lime fill identifies primary commit actions; lime tones identify selection, scheduling, links, focus, and placement. Project labels use five small chromatic hues; destructive red identifies deletion or errors.

Existing project IDs remain compatible with saved data; their displayed names and colors map to Violet, Blue, Green, Lime, and Rose in the web app.

## Typography

**Body and Heading Font:** self-hosted Geist Variable, with the system fallback stack recorded in the frontmatter. The web app imports the variable face.

**Character:** a clear, compact interface sans with stronger task and page titles. No separate display or monospace family is required. Counts, dates, and times use tabular numerals where alignment matters.

### Hierarchy

- **Headline**: workspace headings use the `headline` role; mobile uses `headline-mobile`.
- **Task Title**: the borderless editor title uses `task-title`, stepping down to `task-title-mobile` on mobile. It grows with its content.
- **Title**: ordinary dialog and confirmation headings use `title`. The task editor's compact header remains smaller than its task title.
- **Body / Task Name**: ordinary body text uses `body`; task rows use `task-name` and wrap without truncating the task title.
- **Action / Compact Body**: buttons and desktop form text use the compact roles. Mobile inputs and notes use body-size text to avoid browser zoom.
- **Label / Metadata / Helper / Counter**: supporting roles distinguish field labels, dates and projects, help, and counts. Keep small type for supporting information.

**The Task First Rule.** Task names and editor titles lead the hierarchy. Dates, projects, counts, and help remain supporting information with readable secondary text.

## Layout

Desktop uses a fixed, non-scrolling sidebar and a centered content region. The sidebar is normally (248px), becomes (232px) at widths up to (1050px), and (260px) from (1500px). Collapsing it hides the sidebar and lets the content use the full width. A ResizeObserver sizes paginated project navigation to the available height; account actions stay at the bottom.

The main list is capped at (840px), project boards at (1240px), and the Upcoming date board at (1400px). Desktop content starts with (32px) top and (40px) horizontal padding, narrowing to (28px) horizontal padding on smaller desktops. The page heading separates itself from content with (24px) bottom padding.

At (760px) and below, the sidebar gives way to four fixed bottom destinations: Someday, the numbered Week, Projects, and Profile, plus a capture button. Content uses (16px) horizontal padding, (20px) top padding, and reserves space below for navigation. The page-heading separation becomes (16px). Projects opens a bottom drawer. Board columns scroll horizontally with snap alignment. Safe-area insets protect pinned controls.

Task rows have a minimum height of (44px) on desktop with (8px) vertical padding, and (52px) on mobile with (10px) vertical padding. List task titles use 15px Geist at weight 450, 22px line height, and normal tracking; board titles and subtasks use 14px. Subtasks sit on 28px rows (32px on mobile), with no extra inset between their checkbox gap and title. Completion timestamps use 12px tabular text, separated from the title by 8px. Disclosure and softly rounded square completion controls precede the wrapping task name. Desktop metadata sits on the right and yields to the action tray on hover or keyboard focus. Mobile metadata wraps below the task name and the action menu stays visible. Inline subtasks expand in page flow rather than inside a nested scroll region. Task hover uses a restrained neutral wash, separate from the menu accent, and only appears on devices with hover. Completed tasks show their saved India-time completion timestamp inline with the task title in compact `day/month hour:minute am/pm` form. Long titles wrap within the task column without pushing metadata or actions beyond the row.

The Upcoming week strip covers Monday through Sunday for the selected date's week. Desktop keeps a compact three-part week navigator directly beside the page title: previous week, the start–end range that returns to the current week, and next week. Mobile removes that control entirely and makes the day strip the navigation surface: one horizontal swipe advances exactly one week, then renders only that landed week's tasks. List mode uses the focused (840px) workspace; board mode keeps its wider canvas.

Desktop list mode uses a (104px) vertical day rail beside the selected-day task column, separated by a (32px) gap. The region starts below a top hairline with (24px) padding. The rail stays (24px) from the top of the viewport while the task list scrolls. Each day/date tab is (48px) tall, with an uppercase (11px) day label on the left and a (17px) tabular numeral on the right. The selected tab uses `primary-soft` and `primary-text`, with a stronger numeral and no underline. A (22px) selected-day heading leads the task column. Project groups keep flat task rows, (13px) labels, and (20px) separation after each group. Mobile retains seven equal day/date tabs between top and bottom hairlines, accent text, and the centered selected-day underline. Both presentations omit visible task counts and progress data; accessible tab names retain the full date and task count. An unselected current day uses accent text without an additional marker. Desktop rail tabs accept dropped tasks, using `primary-soft` and a `ring` outline for the hovered destination. The drag preview sits beside the rail so the destination remains visible. Dropping changes only the task date and keeps the selected day open. Hover uses `task-hover`, focus uses `ring`, and the selected desktop tab retains its lime ground on hover. Left/Right moves selection and focus together; the desktop rail also supports Up/Down, including across week boundaries.

On mobile, the strip follows the finger with restrained elastic resistance. It is inset (4px) from the content edge and compresses to (48px) cells with (18px) dates and (8px) vertical strip padding, keeping every day touch target at least (44px) tall. A (48px) drag or intentional flick commits one and only one week; shorter drags return to the current week. The landed strip enters from the travel direction over (180ms), and its selected-day task tree follows over (160ms). Both use the shared exponential ease-out. Reduced motion keeps the swipe gesture functional but switches weeks without spatial movement. Week changes announce the landed range to assistive technology.

Selecting a day opens its existing task list and empty state. Kanban mode retains seven date columns and uses the same title-row week navigator. Tasks inside a selected day or dated Kanban column omit the redundant date label and show only an assigned time. The Week heading keeps two compact icon actions beside its title: a flag for the week's top-level plan and a notebook for its review. Each opens a focused editor with a single heading combining the note type and week number. One full-width surface is visible at a time; a compact eye/pencil icon switches between text editing and rendered Markdown preview. Mobile uses the full-screen dialog treatment. A quiet three-dots action in every page header opens the single page-options menu: List/Kanban is a radio choice and completed-task visibility is an independent checkbox. The shadcn radio, checkbox, and command rows share one text inset so labels remain aligned. Project editing actions join the same menu instead of creating a second overflow trigger. Project Kanban views use To do and Done columns. Completed tasks remain inline at their saved position. Selecting Hide completed removes completed task and subtask rows from the current page without changing stored task state.

Today and the selected Upcoming day group their list by project by default; this is the fixed list structure rather than a page option. Each group starts with only a small icon and project name; its task hierarchy sits immediately below with a slight inset. There are no group counts, cards, badge treatments, or decorative dividers. Someday appears first, followed by active project order. The task rows keep their normal density, suppress redundant project metadata inside a group, and remain valid reorder and cross-project drop targets.

Task creation and editing share one detail workspace. The desktop dialog is capped at (900px) wide and the smaller of (85dvh) or (760px) high, with a flexible writing area and a (238px) planning rail. Its header and footer remain outside one central content scroll region. The writing area's desktop padding is (28px) horizontally and (24px) vertically. On mobile the editor opens at (82dvh); pulling the handle upward or using the expand control makes it full screen. The planning rail becomes a two-column area below the writing content. The header save action and footer actions remain reachable; titles and notes grow without nested scrollbars.

The spacing tokens describe reused gaps and padding, not a requirement to enlarge every compact control. Preserve the density of each actual task, navigation, and planning surface.

## Elevation & Depth

Depth comes primarily from tonal surfaces and quiet borders. Task rows remain flat. Dialogs, drawers, menus, selects, and popovers share the floating shadow recorded in the sidecar; the modal scrim separates them from the workspace. Mobile capture has its own small diffuse shadow.

### Shadow Vocabulary

- **Floating**: `0 16px 48px oklch(0 0 0 / 0.12)` in light mode and `0 20px 64px oklch(0 0 0 / 0.4)` in dark mode for shared floating surfaces.
- **Mobile Capture**: theme-aware `shadow-capture` for the floating mobile capture button.
- **Extension Capture Card**: the shared theme-aware floating shadow for the popup capture card.
- **Extension Settings Card**: the shared theme-aware floating shadow for options cards.

**The Surface Separation Rule.** Tonal grounds and borders establish the working hierarchy. Diffuse shadows reinforce floating surfaces; they do not decorate ordinary task rows.

## Shapes

Shared controls use the `control` radius; compact task cards and icon controls use `compact-control`. Board columns, menus, and popovers use `panel`. Dialogs use `dialog`; the mobile drawer uses `drawer` on its upper corners and becomes square when expanded. Count badges, date backgrounds, and keyboard hints use smaller functional radii. Task and subtask completion controls use 4px corners. Project tags stay inline text and hash icons rather than colored pills.

Icons come from the Phosphor product icon system through semantic aliases in `src/components/ui/icons.ts`. Keep labels or accessible names for actions and use SVG icons.

## Components

### Buttons

Commit actions are clear; supporting actions are quiet. The default primary button uses a deeper lime (#94AD00) in light mode and a restrained lime (#A6BE18) in dark mode, both with dark text, with a tonal hover. Secondary actions use the neutral control ground; outline controls use the input stroke and a restrained translucent ground; ghost controls acquire a tonal hover. Filled destructive buttons use red with near-white text. Standard buttons are (36px) high, with (32px) compact and (40px) large variants; icon variants follow the same size vocabulary. Preserve visible focus and disabled states.

### Chips and Project Tags

Task and subtask title links share compact secondary-surface chips with a site favicon or globe fallback. Multiple links wrap within the title region. Hover and keyboard focus use the original URL-only tooltip. Each chip has one copy button beside its link label, outside the tooltip, available on desktop and touch screens. Subtask editing reuses the main task's per-link label fields. On desktop and mobile, inline subtask previews stay on one line: long text truncates with an ellipsis and titles with links show trailing dots inside the title button. Clicking the title or pressing Enter toggles the full text and wrapping link chips directly in the row. No separate overflow control or editor opens. Space remains the keyboard drag shortcut. Expanded link chips keep the same URL tooltip and copy control.

Dates are compact neutral labels on a quiet gray ground with tabular numerals. Project identity is an inline hash icon and colored label, without a filled pill. Counts use neutral compact badges. A selected day in the week strip uses the same accent foreground and ground as selected navigation.

### Cards / Containers

Project-board columns use the quiet sidebar ground with softly rounded corners and (12px) padding. Their task cards use the background ground and smaller corners. Upcoming cards use a bordered card ground. Keep task content and metadata readable inside the same component; do not make every list row a card.

### Inputs / Fields

Ordinary fields use the background ground, input border, control radius, and (40px) height. Focus changes the border to the ring token with a soft (3px) ring at half opacity; invalid and disabled treatments remain inherited from the shared primitives. Task title, notes, and inline subtask entry are borderless content-sized writing surfaces. Mobile editable text is (16px). Labels remain associated with their inputs even when visually hidden.

### Navigation

Desktop navigation groups capture, smart lists, and projects. Active smart lists and projects use the shared neutral selection ground and foreground; inactive labels use readable sidebar text. Pagination fits projects to available height without sidebar scrolling. Mobile has Someday, the numbered Week destination, Projects, and Profile, with safe-area-aware fixed navigation. Mobile task capture uses only the round floating + button opening the task drawer; list footers and date columns omit inline add buttons and composers. Alt+N adds a task, H shows or hides completed tasks, and Ctrl+B toggles the desktop sidebar. With a task focused, Up/Down moves focus through visible tasks; Enter opens the focused task. On Week, Left/Right switches the selected date; a focused desktop day-rail tab also supports Up/Down. The shortcut dialog is available with Alt+/.

### Dialogs, Drawers, and Menus

AppDialog composes the shared Dialog and Sheet primitives; ConfirmDialog composes AlertDialog. Ordinary dialogs use a left-aligned header, quiet header divider, shared close control, and a separated action footer. The task editor uses a 680px single-column writing surface with a quiet compact header, task actions menu, inline project/date/time controls under the title, and one fixed save footer. Notes, subtasks, and attachments share the same reading width without boxed sections. The expandable mobile drawer preserves this hierarchy with larger touch controls and a single content scroll region. Menus and popovers use the same floating ground, borders, panel radius, and focus colors. Dropdown items have a minimum height of (40px), increasing to (44px) on mobile. Delete actions remain explicit and use confirmation and the existing Undo pattern.

### Planning and Project Selection

The task editor groups Project, Date, and optional Time into a compact wrapping control row below the title. ProjectPicker opens a scrollable list of active projects or Someday. Calendar and time controls use shared shadcn primitives, with (12-hour) time presentation. Date removal also removes the dependent time. Dragging starts from the task's main row activator, applies the sortable transform to that row, and prefers task, subtask, project-section, board-column, or date targets before a closest-center fallback. Placement uses a full-width accent line with a small circular anchor. Grouped sections remain project drop targets.

### Save Feedback

Each task or project editor disables its own submitted fields and submit action during its save while keeping Cancel available. Other workspace actions remain usable. The live saving indicator uses the floating surface and muted text, sitting above mobile navigation. Failures expose Retry and preserve unrelated changes. Successful task completion and deletion retain the existing Undo notification.

Control feedback takes 140ms; panels and sidebar movement take 200ms. Shared ease-out is `cubic-bezier(0.23, 1, 0.32, 1)`; drawers use `cubic-bezier(0.32, 0.72, 0, 1)`. Primary presses scale to 0.98 with reduced-motion support. Progress uses a transform rather than changing width. Drag placement appears immediately so high-frequency reordering stays responsive. Anchored surfaces keep the trigger origin. Reduced motion suppresses movement; theme changes and keyboard navigation stay immediate.

## Do's and Don'ts

### Do:

- **Do** apply the saved Light/Dark theme before first paint and use the authored OKLCH semantic tokens.
- **Do** use contrasting lime fills for primary commit actions and lime treatments for selected, scheduled, focused, and placement states.
- **Do** preserve project color meanings, readable supporting text, and wrapping task titles.
- **Do** compose the owned shadcn primitives and the shared dialog, confirmation, menu, and planning patterns.
- **Do** keep mobile actions reachable, editable text at body size, and long editor content in one central scroll region.
- **Do** show save progress locally while preserving independent workspace actions, Retry, Undo, and reduced motion.

### Don't:

- **Don't** expand accent or project colors into large decorative fills.
- **Don't** use a separate visual language for light and dark themes, editors, or menus.
- **Don't** replace accessible primitives with hand-built selects, command palettes, checkboxes, or focus traps.
- **Don't** add physical texture, decorative imagery, glows, or glass panels to this working interface.
- **Don't** turn flat task lists into a stack of elevated cards or force long task names onto one line.
- **Don't** disable the whole workspace while an independent task or project change saves.

## Week workspace · October 2026

Week opens with the sidebar closed. Day and Board are the only Week presentations; the layout choices live inside the page options menu. The temporary layout comparison control and Agenda are removed. Weekly plan and review use one unframed writing surface, compact Edit/Preview icon controls in the title bar, and a quiet footer with save feedback. Both themes use neutral graphite/white surface layers; controls, selection, and focus use the lime signal while project labels use the five chromatic hues. Preserve Markdown, checkable tasks, explicit saves, failure recovery, and mobile access.

Palette reference: [T3 Code default theme roles](https://github.com/pingdotgg/t3code/blob/main/packages/shared/src/themePalettes.ts). The ToDo adaptation lifts dark surfaces slightly and strengthens text and control contrast.

### Workspace startup

Server rendering and hydration show a centered ToDo logo and neutral session-check status. An unauthorized response navigates to `/sign-in`; protected deep links retain their destination for Google sign-in. Once the session is confirmed, Week uses its noninteractive loading shell while tasks load. Other destinations use a neutral workspace-loading status. Network failures show a retry state rather than sign-in. Reduced motion disables loader animation. Week dates and Day/Board layouts are encoded in the URL and restored by refresh and browser back/forward. The in-app mark, favicon, Apple touch icon, and PWA icons share the lime list mark from `public/favicon.svg`.

Checkboxes use a rich green outline when open and an opaque green fill with a contrasting check when completed, including subtasks and weekly Markdown checklists. Completion uses dedicated tokens independent of the main app accent.

### Search and commands

On desktop (above 760px), ⌘/Ctrl+K and the header search control open a centered, compact command palette. It uses the shared Dialog and cmdk command primitives, graphite/white floating surfaces, quiet section labels, and lime icon feedback for the active command. Search covers active projects, ISO week numbers, Someday, Add task, and keyboard shortcut actions. A bare week number uses the current ISO year; `week 1 2027` or `2027-W01` selects another year. Task content is excluded. Up/Down wraps through results, Enter runs the selection, and Escape restores focus. The palette closes when entering the mobile layout and does not interrupt an existing dialog or popover.

The task editor and inline composer project picker include a search field above the scrollable list. Someday, active projects, and the currently selected archived project retain their labels and selection check. Filtering, Up/Down, Enter, Escape, and pointer selection work on both desktop and mobile. Reopening clears the search while preserving the draft selection.

Lime is tuned by theme: light-mode fills use #94AD00 for more weight, while dark-mode fills use #A6BE18 to avoid glare. Completion uses natural green #168443 with a white check in both themes.

Light-mode canvas uses soft off-white #F6F6F4, with #FAFAF8 cards and popovers to reduce glare while retaining subtle surface separation.

### Task scheduling picker

Scheduling uses a compact 320px desktop popover with three tooltip-labeled date icons above a Monday-first calendar, plus an explicit time row and fixed save footer. On mobile it becomes a full-width bottom sheet with horizontal date shortcuts and safe-area padding. Today, Tomorrow, and This Sunday describe exact dates; Remove date clears time too. The panel is hosted independently of its task row, preserving the draft when an optimistic move removes that row or a save fails. Date badges also open scheduling.

Task descriptions share the weekly Markdown renderer, with compact Edit/Preview icons and interactive task lists that update the draft. Task rows show compact, softly tinted description and attachment icon chips when present, without a numeric attachment count. The editor keeps image thumbnails (capped at 180px wide) and document rows with preview, download, and delete actions. Shift-clicking a task delete action skips confirmation and retains Undo.

### Attachment resilience and image navigation

Attachment reads distinguish loading, a persistent inline failure with Retry, and a successfully empty list. A failed read retains the known attachment indicator; successful reads and mutations update only the affected task. Image viewing retains wheel, pinch, and drag while adding 40px zoom, reset, and directional pan buttons. The zoom percentage is a polite live status. Plus/minus, arrow keys (Shift for a larger pan step), and 0/Home operate within the viewer; Escape closes it and restores thumbnail focus. Controls wrap on narrow screens and respect safe-area padding.

Workspace subscriptions select only the values or actions each surface needs. Save acknowledgements retain unchanged task trees and array references. Task-row memoization uses stable task objects, callbacks, drag sensors, and sortable ID lists; drag and actual content changes still update their affected rows.

## Native app addendum · October 2026

This section scopes the incumbent world to `apps/mobile`. The preceding web rules remain the web authority; native platform adaptations do not replace its tokens, components, or browser behavior. The native app keeps Geist, off-white and graphite surfaces, restrained lime actions, independent green completion, small project hues, and flat wrapping task rows. No new visual identity or approved native comp was introduced.

### Colors and typography

Native colors derive from the shared canonical `packages/design-tokens/tokens.css`. `scripts/native-colors.mjs` generates both the native utility palette (`native.css`) and direct-style colors (`src/colors.generated.ts`) as sRGB, resolving aliases and alpha; `--check` detects stale output. Native controls and utilities consume those same generated roles rather than separately maintained palettes. Bundled Geist Regular, Medium, and Semibold provide native workspace headers and task editor titles at (24 logical pixels), editable body text at (16), and wrapping task names at (15) with (22) line height. Supporting labels remain secondary.

System, Light, and Dark are saved appearance choices presented as three explicit radio controls, each at least (48 logical pixels) high. The selected choice uses the existing lime selection ground and ink, with checked state exposed to assistive technology. Resolved Uniwind appearance drives utilities and native color props; React Native Appearance mirrors the preference for native system controls, with its unsupported setter omitted on web. Native headers, tabs, menu/date-picker hosts, keyboard appearance, SystemUI background, status bar, and Android navigation-bar icon style follow the same resolved theme. Validate all these surfaces together when checking a native theme.

### Layout and components

**The Native Task First Rule.** A numbered Week opens with the platform header, a compact actual month/day range and year, seven dated day choices, and the selected day's tasks. Keep capture singular: Android uses one bottom-right floating Add task action above the tab bar; iOS uses the native header action.

Expo Router supplies four native destinations—Someday, numbered Week, Projects, and Profile—with a native stack per tab. Android and the Expo web runtime share a measured app bar with a (56 logical pixels) minimum content height; that header owns the top safe-area inset once. iOS retains its native header. The web runtime uses accessible icon-and-label bottom tabs without replacing native tabs. The dated strip keeps (48) minimum-width and (64) minimum-height cells. Narrow screens or larger text enable horizontal day scrolling; page options retain previous/next/today. Task rows have a (56) minimum height; ordinary buttons, fields, and completion hit areas have a (48) minimum. Completion remains a small green square inside its larger hit area. Parent and ordinary task checkboxes and titles share the same leading alignment; subtask disclosure sits after the title, before task options.

Task, project, and weekly editors use normal native-stack pushes on Android and full-screen modals on iOS. Keep the header compact, task title and notes borderless, metadata beside related choices, and one central content scroll region. Searchable project and parent-task sheets preserve the current choice, clear search on close, and provide explicit empty results. Save and Cancel remain in the shared footer outside the scroll region, with safe areas and keyboard-controller avoidance accounting for the measured header height. Disabled Save uses an opaque neutral surface and muted label; enabled commits retain lime.

Owned React Native Reusables primitives and the Uniwind-adapted safe-area view supply native layouts; TanStack Query supplies server-data reads. `@expo/ui` supplies native menus, date/time controls, and switches. The Expo web runtime uses a React Native Reusables dropdown-menu fallback with keyboard navigation, Escape dismissal, and focus restoration. Shared web text is nonselectable by default; content that needs copying, including the account email, opts into selection. Android owns its Compose menu/date/time hosts so popup surfaces, text, and selected states use the shared palette. Android date selection translates Material UTC calendar days to the selected wall-clock day. iOS keeps date/time changes in a local draft until Done; Cancel dismisses without committing. Native tabs use platform symbols and content icons currently use Lucide; this does not redefine the incumbent web Phosphor system.

### Motion and states

Reanimated's native CSS transition API applies (140ms) press feedback to scale (0.98), using the shared exponential ease-out. Gesture Handler and Reanimated track week swipes at (20%) of finger movement; a (48) drag or intentional flick changes one week and returns over (300ms). Reduced motion removes press scaling and spatial tracking while preserving the actions; native-stack transitions use a fade. `motion/react` applies to the web implementation only.

Loading, empty, disconnected, and retry states use the same quiet surfaces and typography. Loaded tasks remain visible during connection failures. Local save feedback preserves drafts and independent work. The shared draft guard commits a disabled native removal guard before approved exits; mounted task/project editors retain cached records through optimistic removal. These navigation behaviors require runtime checks as well as source review.

These native rules describe implemented source, not native visual acceptance. The prior PR #23 finish review disposition is **recapture**: the native evidence gate remains open, no native source/visual/ship approval occurred, and no native detector ran. The October 16 layout follow-up adds actual Expo web runtime captures and interaction checks; this narrower web evidence does not clear the native gate. See `apps/mobile/UI_REPAIR.md` for verification limits and outstanding native captures.
