---
name: "ToDo"
description: "A focused, dark-only task workspace with a premium neutral interface."
colors:
  background: "oklch(0.16 0.004 285)"
  foreground: "oklch(0.96 0.003 285)"
  card: "oklch(0.215 0.006 285)"
  popover: "oklch(0.24 0.007 285)"
  primary: "oklch(0.94 0.004 285)"
  primary-foreground: "oklch(0.19 0.006 285)"
  primary-hover: "oklch(0.99 0.001 285)"
  primary-text: "oklch(0.8 0.095 285)"
  primary-soft: "oklch(0.285 0.025 285)"
  secondary: "oklch(0.29 0.008 285)"
  secondary-foreground: "oklch(0.9 0.004 285)"
  muted: "oklch(0.235 0.006 285)"
  muted-foreground: "oklch(0.75 0.008 285)"
  subtle-foreground: "oklch(0.72 0.008 285)"
  accent: "oklch(0.3 0.01 285)"
  accent-foreground: "oklch(0.96 0.003 285)"
  destructive: "oklch(0.56 0.18 25)"
  destructive-foreground: "oklch(0.8 0.12 25)"
  border: "oklch(0.29 0.008 285)"
  input: "oklch(0.38 0.009 285)"
  control-border: "oklch(0.56 0.012 285)"
  ring: "oklch(0.76 0.09 285)"
  sidebar: "oklch(0.185 0.006 285)"
  sidebar-foreground: "oklch(0.8 0.006 285)"
  sidebar-border: "oklch(0.275 0.008 285)"
  project-violet: "oklch(0.76 0.12 295)"
  project-blue: "oklch(0.75 0.12 249)"
  project-green: "oklch(0.76 0.12 165)"
  project-orange: "oklch(0.79 0.13 70)"
  project-rose: "oklch(0.76 0.13 355)"
  overlay: "oklch(0.08 0.003 285 / 0.8)"
  on-destructive: "oklch(0.99 0 0)"
typography:
  headline:
    fontFamily: "\"Geist Variable\", Geist, -apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "26px"
    fontWeight: 650
    lineHeight: 1.3
    letterSpacing: "-0.7px"
  headline-mobile:
    fontSize: "25px"
    fontWeight: 650
    lineHeight: 1.3
    letterSpacing: "-0.7px"
  task-title:
    fontFamily: "\"Geist Variable\", Geist, -apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "27px"
    fontWeight: 650
    lineHeight: 1.25
    letterSpacing: "-0.7px"
  task-title-mobile:
    fontSize: "24px"
    fontWeight: 650
    lineHeight: 1.3
    letterSpacing: "-0.7px"
  title:
    fontSize: "18px"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "-0.35px"
  body:
    fontFamily: "\"Geist Variable\", Geist, -apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
  task-name:
    fontSize: "16px"
    fontWeight: 450
    lineHeight: 1.5
  action:
    fontSize: "14px"
    fontWeight: 500
    lineHeight: "20px"
  compact-body:
    fontSize: "14px"
    lineHeight: 1.5
  label:
    fontSize: "12px"
    fontWeight: 500
    lineHeight: 1.5
  metadata:
    fontSize: "12px"
  helper:
    fontSize: "11px"
  counter:
    fontSize: "10px"
rounded:
  keyboard: "4px"
  counter: "5px"
  date: "6px"
  nav: "7px"
  compact-control: "8px"
  control: "10px"
  panel: "12px"
  dialog: "16px"
  drawer: "18px"
  circle: "50%"
spacing:
  tight: "4px"
  compact: "8px"
  row: "16px"
  panel: "24px"
  editor: "28px"
  page: "40px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    typography: "{typography.action}"
    rounded: "{rounded.control}"
    padding: "8px 16px"
    height: "36px"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
    textColor: "{colors.primary-foreground}"
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.secondary-foreground}"
    rounded: "{rounded.control}"
    padding: "8px 16px"
    height: "36px"
  button-outline:
    backgroundColor: "color-mix(in oklch, var(--input) 30%, transparent)"
    textColor: "{colors.foreground}"
    rounded: "{rounded.control}"
    padding: "8px 16px"
    height: "36px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.foreground}"
    rounded: "{rounded.control}"
    padding: "8px 16px"
    height: "36px"
  button-destructive:
    backgroundColor: "{colors.destructive}"
    textColor: "{colors.on-destructive}"
    rounded: "{rounded.control}"
    padding: "8px 16px"
    height: "36px"
  input:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    typography: "{typography.compact-body}"
    rounded: "{rounded.control}"
    padding: "4px 12px"
    height: "40px"
  nav-selected:
    backgroundColor: "{colors.primary-soft}"
    textColor: "{colors.primary-text}"
    rounded: "{rounded.control}"
    padding: "8px 10px"
    height: "36px"
  project-tag:
    textColor: "{colors.project-violet}"
    typography: "{typography.metadata}"
  task-date:
    backgroundColor: "{colors.primary-soft}"
    textColor: "{colors.primary-text}"
    rounded: "{rounded.date}"
    padding: "0 6px"
  board-card:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.compact-control}"
    padding: "2px 8px"
  dialog:
    backgroundColor: "{colors.popover}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.dialog}"
  completion:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.circle}"
    size: "18px"
---

# Design System: ToDo

## Overview

**Creative North Star: "A Quiet Workspace"**

ToDo is a dark-only workspace for daily task capture, planning, and completion. The user chose a premium dark direction referencing Linear and Vercel: neutral charcoal surfaces, off-white primary actions, restrained violet selection, and Geist. Flat task rows keep the work itself prominent; consistent editors, menus, and confirmation surfaces make actions predictable.

The reusable foundation is the owned shadcn/ui component library built on Radix. Application compositions use the same semantic tokens, Phosphor icons, and focus treatments. Desktop detail editing uses a writing area beside a planning rail; mobile uses an expandable drawer with reachable actions. This is a working interface, without physical textures or decorative imagery.

**Key Characteristics:**

- Dark charcoal surfaces with readable near-white task text.
- Off-white commit actions and restrained violet selection and scheduling cues.
- Geist typography, flat rows, quiet borders, and consistent rounded controls.
- Shared editor headers and actions with one central content scroll region.
- Local save progress, independent workspace actions, and recoverable failures.

## Colors

The frontmatter preserves the OKLCH source values in `src/app/globals.css`; it is the normative token layer. The root and dark selectors share one palette and `color-scheme: dark`. There is no light palette or theme switch.

### Primary

- **Off-white Action** (`primary`): the principal commit button and completed task checkbox.
- **Action Ink** (`primary-foreground`): dark text and checks on the off-white action surface.
- **Bright Action Hover** (`primary-hover`): the brighter hover state of primary buttons.

### Secondary

- **Quiet Violet** (`primary-text`): selected navigation, schedule labels, links, caret, and drag placement cues.
- **Violet Ground** (`primary-soft`): a restrained selection and schedule background, including the sidebar capture action.
- **Violet Focus** (`ring`): the visible keyboard-focus treatment for shared controls.

### Tertiary

- **Project Violet, Blue, Green, Orange, and Rose** (`project-*`): project identity in hash icons, labels, and project color selection. These colors do not encode priority.
- **Destructive Red** (`destructive`): explicit destructive action backgrounds and error borders.
- **Readable Destructive Text** (`destructive-foreground`): deletion labels and destructive menu actions on dark surfaces.
- **Destructive Button Text** (`on-destructive`): the near-white label on a filled destructive button.

### Neutral

- **Charcoal Workspace** (`background`): the main working canvas and ordinary input background.
- **Quiet Sidebar** (`sidebar`): navigation and project-board column grounds.
- **Task Surface** (`card`): containers and the task editor's planning rail.
- **Floating Surface** (`popover`): dialogs, drawers, dropdown menus, selects, and popovers.
- **Soft Control Ground** (`secondary`, `muted`, `accent`): secondary actions, count surfaces, loading shapes, and hover states.
- **Near-white Text** (`foreground`, `accent-foreground`): task titles and leading content.
- **Secondary Text** (`secondary-foreground`, `sidebar-foreground`): supporting control and navigation labels.
- **Muted and Subtle Text** (`muted-foreground`, `subtle-foreground`): readable help, metadata, and counts.
- **Quiet Dividers** (`border`, `sidebar-border`): row, section, and surface separation.
- **Field and Completion Outlines** (`input`, `control-border`): stronger outlines for editable fields and small completion controls.
- **Modal Scrim** (`overlay`): the shared dark overlay for dialogs, sheets, and confirmations.

**The Accent Restraint Rule.** Off-white identifies primary commit actions. Violet identifies selection, scheduling, links, focus, and placement. Project colors identify ownership; destructive red identifies deletion or errors.

The browser extension uses the same charcoal, off-white, violet, and Geist direction through its local custom properties. Its popup and options screens retain their compact density and existing workflows; their local muted surfaces are not alternate app themes.

## Typography

**Body and Heading Font:** self-hosted Geist Variable, with the system fallback stack recorded in the frontmatter. The web app imports the variable face; the extension bundles the same face with `font-display: swap`.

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

The main list is capped at (960px), project boards at (1240px), and the Upcoming date board at (1400px). Desktop content starts with (32px) top and (40px) horizontal padding, narrowing to (28px) horizontal padding on smaller desktops. The page heading separates itself from content with (24px) bottom padding.

At (760px) and below, the sidebar gives way to five fixed bottom destinations, a capture button, and a header account control. Content uses (16px) horizontal padding, (20px) top padding, and reserves space below for navigation. The page-heading separation becomes (16px). Mobile Search is a dedicated screen; Projects opens a bottom drawer. Board columns scroll horizontally with snap alignment. Safe-area insets protect pinned controls.

Task rows have a minimum height of (56px) on desktop and (60px) on mobile, with (12px) vertical padding. Disclosure and circular completion precede the wrapping task name. Desktop metadata sits on the right and yields to the action tray on hover or keyboard focus. Mobile metadata wraps below the task name and the action menu stays visible. Inline subtasks expand in page flow rather than inside a nested scroll region.

The Upcoming week strip covers Monday through Sunday for the selected date's week. Selecting a day opens its list; board mode presents seven date columns. Project boards use To do and Done columns. Completed history remains collapsed by default and paginated; the layout does not add a second scrolling list inside a task row.

Task creation and editing share one detail workspace. The desktop dialog is capped at (900px) wide and the smaller of (85dvh) or (760px) high, with a flexible writing area and a (238px) planning rail. Its header and footer remain outside one central content scroll region. The writing area's desktop padding is (28px) horizontally and (24px) vertically. On mobile the editor opens at (82dvh); pulling the handle upward or using the expand control makes it full screen. The planning rail becomes a two-column area below the writing content. The header save action and footer actions remain reachable; titles and notes grow without nested scrollbars.

The spacing tokens describe reused gaps and padding, not a requirement to enlarge every compact control. Preserve the density of each actual task, navigation, and planning surface.

## Elevation & Depth

Depth comes primarily from tonal surfaces and quiet borders. Task rows remain flat. Dialogs, drawers, menus, selects, and popovers share the floating shadow recorded in the sidecar; the modal scrim separates them from the workspace. Mobile capture has its own small diffuse shadow. The extension uses soft card shadows at its smaller scale.

### Shadow Vocabulary

- **Floating**: `0 16px 48px oklch(0 0 0 / 0.35)` for shared floating surfaces.
- **Mobile Capture**: `0 6px 20px oklch(0.05 0 0 / 0.4)` for the floating mobile capture button.
- **Extension Capture Card**: `0 8px 24px rgba(0, 0, 0, 0.12)` for the popup capture card.
- **Extension Settings Card**: `0 18px 40px rgba(0, 0, 0, 0.14)` for options cards.

**The Surface Separation Rule.** Tonal grounds and borders establish the working hierarchy. Diffuse shadows reinforce floating surfaces; they do not decorate ordinary task rows.

## Shapes

Shared controls use the `control` radius; compact task cards and icon controls use `compact-control`. Board columns, menus, and popovers use `panel`. Dialogs use `dialog`; the mobile drawer uses `drawer` on its upper corners and becomes square when expanded. Count badges, date backgrounds, and keyboard hints use smaller functional radii. Task and subtask completion controls are circles. Project tags stay inline text and hash icons rather than colored pills.

Icons come from the Phosphor product icon system through semantic aliases in `src/components/ui/icons.ts`. Keep labels or accessible names for actions and use SVG icons, including in the extension.

## Components

### Buttons

Commit actions are clear; supporting actions are quiet. The default primary button uses off-white with dark ink and a brighter hover. Secondary actions use the neutral control ground; outline controls use the input stroke and a restrained translucent ground; ghost controls acquire a tonal hover. Filled destructive buttons use red with near-white text. Standard buttons are (36px) high, with (32px) compact and (40px) large variants; icon variants follow the same size vocabulary. Preserve visible focus and disabled states.

### Chips and Project Tags

Dates are compact violet labels on a soft violet ground with tabular numerals. Project identity is an inline hash icon and colored label, without a filled pill. Counts use neutral compact badges. A selected day in the week strip uses the same violet foreground and ground as selected navigation.

### Cards / Containers

Project-board columns use the quiet sidebar ground with softly rounded corners and (12px) padding. Their task cards use the background ground and smaller corners. Upcoming cards use a bordered card ground. Keep task content and metadata readable inside the same component; do not make every list row a card.

### Inputs / Fields

Ordinary fields use the background ground, input border, control radius, and (40px) height. Focus changes the border to the ring token with a soft (3px) ring at half opacity; invalid and disabled treatments remain inherited from the shared primitives. Task title, notes, and inline subtask entry are borderless content-sized writing surfaces. Mobile editable text is (16px). Labels remain associated with their inputs even when visually hidden.

### Navigation

Desktop navigation groups capture, search, smart lists, and projects. Active smart lists and projects use the shared violet selection ground and foreground; inactive labels use readable sidebar text. Pagination fits projects to available height without sidebar scrolling. Mobile has Someday, Today, the numbered Week destination, Search, and Projects, with safe-area-aware fixed navigation. The extension keeps its existing Focus and Upcoming tabs; those tabs do not define web navigation.

### Dialogs, Drawers, and Menus

AppDialog composes the shared Dialog and Sheet primitives; ConfirmDialog composes AlertDialog. Ordinary dialogs use a left-aligned header, quiet header divider, shared close control, and a separated action footer. The task editor reuses these visual relationships at its wider two-zone size and expandable mobile-drawer size. Menus and popovers use the same floating ground, borders, panel radius, and focus colors. Dropdown items have a minimum height of (40px), increasing to (44px) on mobile. Delete actions remain explicit and use confirmation and the existing Undo pattern.

### Planning and Project Selection

The planning rail aligns Project, Date, and optional Time labels with compact actions. ProjectPicker opens a searchable modal popover for active projects or Someday; the task menu's Move to project flow uses its focused command dialog. Calendar and time controls use shared shadcn primitives, with (12-hour) time presentation. Date removal also removes the dependent time. Drag placement uses a full-width violet line with a small circular anchor; existing task hierarchy and drop behavior remain intact.

### Save Feedback

Each task or project editor disables its own submitted fields and submit action during its save while keeping Cancel available. Other workspace actions remain usable. The live saving indicator uses the floating surface and muted text, sitting above mobile navigation. Failures expose Retry and preserve unrelated changes. Successful task completion and deletion retain the existing Undo notification.

Common state transitions take roughly (140–200ms). Drawer expansion and sidebar movement use the observed (200ms) treatment. Reduced motion removes decorative transition and animation duration, including the completion pause; it does not hide state changes. The sidecar contains the exact reusable motion values and primitive previews.

## Do's and Don'ts

### Do:

- **Do** keep the app dark before first paint and use the authored OKLCH semantic tokens.
- **Do** use off-white for primary commit actions and violet for selected, scheduled, focused, and placement states.
- **Do** preserve project color meanings, readable supporting text, and wrapping task titles.
- **Do** compose the owned shadcn primitives and the shared dialog, confirmation, menu, and planning patterns.
- **Do** keep mobile actions reachable, editable text at body size, and long editor content in one central scroll region.
- **Do** show save progress locally while preserving independent workspace actions, Retry, Undo, and reduced motion.

### Don't:

- **Don't** use the violet selection accent as the primary button fill.
- **Don't** add a light-mode switch or a separate visual language for editors and menus.
- **Don't** replace accessible primitives with hand-built selects, command palettes, checkboxes, or focus traps.
- **Don't** add physical texture, decorative imagery, glows, or glass panels to this working interface.
- **Don't** turn flat task lists into a stack of elevated cards or force long task names onto one line.
- **Don't** disable the whole workspace while an independent task or project change saves.
