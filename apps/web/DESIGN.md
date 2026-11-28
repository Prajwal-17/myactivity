---
name: MyActivity
description: A personal planner that is a calendar which happens to hold tasks.
colors:
  canvas: '#141414'
  rail: '#090909'
  rail-fill: '#2a2a2a'
  well: '#1b1b1b'
  raised: '#222222'
  card: '#1b1b1b'
  grid-line: '#2a2a2a'
  ink: '#f5f5f5'
  ink-secondary: '#b5b5b5'
  ink-tertiary: '#929292'
  accent: '#346bf1'
  on-accent: '#ffffff'
  accent-soft: '#20294a'
  hairline: '#303030'
  hairline-strong: '#737373'
  now-line: '#ff5776'
  completion: '#47dfa0'
  destructive: '#ad3048'
  project-violet: '#cbaaff'
  project-blue: '#74c2ff'
  project-green: '#50d99c'
  project-orange: '#ffb76c'
  project-rose: '#ffa2c0'
typography:
  display:
    fontFamily: 'Geist Variable, Geist, sans-serif'
    fontSize: '34px'
    fontWeight: 600
    lineHeight: 1.1
  title:
    fontFamily: 'Geist Variable, Geist, sans-serif'
    fontSize: '22px'
    fontWeight: 600
    lineHeight: 1.25
  body:
    fontFamily: 'Geist Variable, Geist, sans-serif'
    fontSize: '14px'
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: 'Geist Variable, Geist, sans-serif'
    fontSize: '11px'
    fontWeight: 500
    lineHeight: 1.4
rounded:
  chip: '4px'
  block: '6px'
  input: '6px'
  menu: '8px'
  dialog: '10px'
  pill: '9999px'
spacing:
  tight: '4px'
  row: '8px'
  region: '16px'
  group: '24px'
  page: '40px'
components:
  button-primary:
    backgroundColor: '{colors.accent}'
    textColor: '{colors.on-accent}'
    rounded: '{rounded.input}'
    height: '32px'
  button-ghost:
    backgroundColor: 'transparent'
    textColor: '{colors.ink-secondary}'
    rounded: '{rounded.input}'
    height: '32px'
  nav-item:
    backgroundColor: 'transparent'
    textColor: '{colors.ink-secondary}'
    rounded: '{rounded.menu}'
    height: '32px'
  nav-item-active:
    backgroundColor: '{colors.accent-soft}'
    textColor: '{colors.accent}'
    rounded: '{rounded.menu}'
    height: '32px'
  month-chip:
    backgroundColor: '{colors.raised}'
    textColor: '{colors.ink}'
    rounded: '{rounded.chip}'
    height: '20px'
  time-block:
    backgroundColor: '{colors.rail-fill}'
    textColor: '{colors.ink}'
    rounded: '{rounded.block}'
  input:
    backgroundColor: 'transparent'
    textColor: '{colors.ink}'
    rounded: '{rounded.input}'
    height: '36px'
---

# Design System: MyActivity

## Overview

**Creative North Star: "The Midnight Grid"**

MyActivity's web face is a dark, quiet calendar. Time is spatial: the primary
object on screen is a grid of hours, and every task that has a when lives on it
as a flat block or chip colored only by its project. The chrome around the grid
— a sunken graphite rail holding the account, counted navigation
and a compact bottom action row — comes from Any.do's "My Day" framing; the
grid keeps its compact calendar density, hairlines and type discipline. Depth is communicated by lightness steps between three
planes (sunken rail < canvas < raised), never by boxes or shadows. One vivid blue accent gives actions and selection their emphasis, while project hues and status colors make a dense schedule easier to scan.

Restraint is the carry-over from the app's previous identity: Geist Variable,
the green completion with its check-draw animation, the shared spacing/motion
tokens, keyboard-first habits, and a strict no-imagery rule. Empty states are
one quiet line and one action. Nothing bounces; drag is the only rich motion.

**Key characteristics:**

- A sunken rail, a calendar canvas, and raised cards and overlays.
- Neutral separators follow their surfaces. Control outlines are brighter than grid lines.
- One blue accent for today, selection, primary actions, and focus.
- Project colors are data: hue bars, dots, chips — never UI decoration.
- Tabular numerals everywhere time appears.
- Keyboard-complete: `D W M A`, `T`, `J`/`K`, `C`, `⌥T`, `⌘K`, `Del`, `Esc`.

## Colors

T3 Code’s default dark theme anchors the graphite rail, canvas, and blue
action color. Blue is the only palette: surfaces keep the rail < canvas < card
< popover depth ramp with one vivid accent for today, selection, actions, and
focus. Text ramps stay bright enough for 4.5:1 contrast on the lightest raised
surface.

| Role                | Color     |
| ------------------- | --------- |
| Canvas              | `#141414` |
| Rail                | `#090909` |
| Overlay             | `#222222` |
| Separator           | `#303030` |
| Default blue accent | `#346bf1` |

### Named Rules

**The Color-Is-Data Rule.** You can remove every project color and the interface
still makes sense; you can remove the accent from the UI chrome and nothing
loses its meaning. The accent is used on ≤ a handful of elements per screen.

**The One-Device Rule.** An element gets a hairline _or_ a fill _or_ a shadow —
never two. Depth is a lightness step; shadows are reserved for floating layers.

## Icons

Lucide icons use a 1.75 stroke by default, with explicit weights reserved for functional details such as checkmarks.

## Typography

**Font:** Geist Variable (self-hosted via fontsource), with system fallbacks.
Times, day numbers and durations always set `font-variant-numeric: tabular-nums`.

**Character:** small, medium-weight, neutral — hierarchy comes from size,
weight and gray level, never from color. compact calendar density with Geist letterforms.

### Hierarchy

- **Title** (600, 22px/1.25): view title in the toolbar ("November 2026").
- **Section label** (500, 15px): dialog titles, sidebar section labels.
- **Body** (400, 14px / 400–500, 13px): nav items, buttons, day headers, list
  rows, editor content, menu items.
- **Block title** (500, 12px): event block titles, month chip titles.
- **Label** (400/500, 11px): gutter times ("9 AM"), chip time prefixes,
  "+3 more", timestamps, day-header weekdays (uppercase 500, 0.6px tracking —
  the one sanctioned letter-spacing).

### Named Rules

**The Tabular-Time Rule.** Anything that displays a time or count uses tabular
numerals; jittering digits are a bug.

**The Small-Type Rule.** The app is scanned, not read: 11–14px carries almost
everything, with larger headings reserved for page titles.

## Layout

Two shells share the canvas language. The planner shell pairs a sunken rail
with a flexible main area; the legacy calendar keeps the full-height sidebar.

- **Planner rail** (232px, hidden below 1100px where it becomes a left
  drawer dialog): brand row, Search with its `⌘K`/`Ctrl K` hint, counted
  navigation (Today / Inbox with an unread-style count / Upcoming /
  Projects / Notes, 36px rows), live sync status, keyboard shortcuts, active
  Projects with `+` and color-dot rail links, then Calendar (legacy) and
  Settings at the bottom.
- **Planner top bar** (below 1100px only): navigation drawer trigger, search
  and settings. Below **768px** a five-slot bottom navigation mirrors the
  rail destinations and the top bar disappears on notes detail.
- **Legacy calendar sidebar** (248px, collapsible to 0, `/calendar` only):
  counted navigation (Today / Next 7 days / Calendar / All tasks / Inbox,
  36px rows), Projects with `+`, and a bottom row with New task and account
  controls.
- **Page controls**: sync status, shortcuts and theme control are integrated
  into the planner pages; the calendar keeps its workspace header.
- **View toolbar**: Today button, `‹ ›` chevrons, 22px period label, right-aligned
  `D W M A` switcher and hide-completed.
- **Day view**: 56px time gutter, sticky header + all-day row, 24×56px hour
  rows (half-hour lines at half opacity), now-line on a minute interval,
  initial scroll at 7:00 AM.
- **Calendar week**: seven timed columns with a shared time axis and all-day row; narrow screens scroll horizontally.
- **Upcoming**: a list-first 720px column of seven day sections. Each section has a weekday/number header that opens the Day view and a per-day add control; tasks are plain rows, drag targets highlight on hover, and completed tasks fold into a `Completed` disclosure. `‹ ›` shifts the seven-day window and an explicit `?date=` anchor pins a different week. Today is a dated task list.
- **Month view**: six equal Monday-first weeks fit the available viewport; task capacity adapts to row height and remaining tasks open from the overflow control.
- **Agenda**: 840px max-width column, sticky day headers.

Spacing rhythm is 4px-based (4/8/16/24/28/40 constants shared with mobile);
rows breathe 6–8px block-padding, regions 12–16px. Below **760px** the calendar
shell becomes the mobile navigation + compact layouts; below **1050px** the
legacy calendar sidebar starts collapsed, while the planner rail already
switches to its drawer at **1100px**.

## Elevation & Depth

Depth is tonal, not shadowed. The three planes carry all structure; fills
between planes (`rail-fill`, `well`, `accent-soft`) handle hover/well states.
Shadows exist only for true floating layers:

- **Floating** (`0 20px 64px rgba(0,0,0,0.5)`): menus, popovers, dialogs,
  dragged blocks.
- **Capture** (`0 6px 20px rgba(0,0,0,0.45)`): drag lift.
- **Subtle/2xs/xs**: hairline-adjacent definition on raised edges.

### Named Rules

**The Flat-By-Default Rule.** Blocks, chips, rows and columns are flat at
rest. A shadow appears only when an element is actually floating above the
page (drag) or is a modal surface.

## Shapes

Radii map to element scale: dialogs **12px**, menus/popovers **8px**,
nav rows and inputs **6px**, and event blocks and chips **4px**.
Blocks carry a 3px solid project-hue
bar on the left inside their radius. Grid lines are 1px; only the now-line is
2px.

## Components

### Buttons

- **Shape:** softly squared rectangles (6px); toolbar controls are 32px tall.
- **Primary:** palette accent with on-accent text — Create, New task.
- **Ghost/quiet:** transparent on their plane, Text 2, `rail-fill`/`accent`
  hover fills; press feedback `scale(0.97)` 120ms ease-out.
- **Focus:** 2px `--ring` outline at 2px offset, visible on all three planes.

### Time blocks (signature)

- **Shape:** compact 4px corners, absolutely positioned; overlap packs into equal lanes.
- **Anatomy:** a muted project-colored surface with a 3px hue bar, 12px one-line title, 11px time on ≥45-min blocks,
  subtask count chip; completed = strikethrough + 40% opacity.
- **States:** hover `rail-fill`; selected = 26% project fill + full-strength
  outline; dragged = lift (`capture` shadow + scale 1.02, 0ms).

### Month chips / all-day pills

- **Shape:** 4px radius; 20px minimum chip height.
- **Anatomy:** a quiet project tint and colored leading edge, checkbox + 12px title;
  timed chips carry an 11px "2 PM" prefix.

### Inputs

- **Style:** 6px radius, transparent fill, hairline-strong border, 13–14px.
- **Focus:** caret uses `primary-text`; ring outline per the global focus rule.
- **Wells:** search and per-column Add Task use `well` fills inside pills.

### Navigation (sidebar)

- **Rows:** 32px, 16px icon + 13px Text 2 label + count (11px/500; hidden at 0).
  Active uses `sidebar-accent` and `sidebar-accent-foreground`. Project rows show a color dot and task count.
- **Projects:** 10px hue dot rows; hover reveals the visibility checkbox.

### Popovers / dialogs

- 8px/10px radius on `raised`, `floating` shadow, a restrained fade from
  the trigger origin; keyboard-opened quick-create skips the animation.
- Dialogs use 16px outer padding, compact 15px titles and 12px section gaps.
  Lists inside dialogs use roughly 32–40px desktop rows; touch-facing controls
  use larger targets on small screens. Editors retain enough space for content.

## Do's and Don'ts

### Do:

- Do keep every schedulable thing draggable onto the grid — the signature move.
- Do use hue at fixed mixes for event fills and verify event text ≥ 4.5:1.
- Do label every block/chip with its title text; color is never the only cue.
- Do keep `prefers-reduced-motion` faithful: opacity/color only, no movement.
- Do use the palette's grid, divider, and control tokens for their respective edges.

### Don't:

- Don't add illustrations or empty-state art — one quiet line + one action.
- Don't introduce a second accent; red is the now-line, green is completion.
- Don't letter-space anything except the 11px uppercase micro-labels.
- Don't put shadows on resting surfaces; lightness steps do that work.
- Don't animate keyboard-initiated actions or view switches.
