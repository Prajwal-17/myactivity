---
name: MyActivity
description: A personal planner that is a calendar which happens to hold tasks.
colors:
  canvas: '#131314'
  rail: '#0e0f10'
  rail-fill: '#303034'
  well: '#1d1e20'
  raised: '#28292d'
  ink: '#f5f5f5'
  ink-secondary: '#d0d0d5'
  ink-tertiary: '#aaaab3'
  accent: '#4965e8'
  on-accent: '#ffffff'
  accent-soft: '#293d78'
  hairline: '#ffffff1f'
  hairline-strong: '#ffffff33'
  now-line: '#e93850'
  completion: '#19d49b'
  destructive: 'oklch(0.5551 0.1762 21.65)'
  project-violet: '#bd90ff'
  project-blue: '#49b7ff'
  project-green: '#12d6a1'
  project-orange: '#ffac40'
  project-rose: '#ff6f91'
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
planes (sunken rail < canvas < raised), never by boxes or shadows. Electric blue anchors actions and selection, while vivid project hues and status colors make a dense schedule easier to scan.

Restraint is the carry-over from the app's previous identity: Geist Variable,
the green completion with its check-draw animation, the shared spacing/motion
tokens, keyboard-first habits, and a strict no-imagery rule. Empty states are
one quiet line and one action. Nothing bounces; drag is the only rich motion.

**Key characteristics:**

- Three neutral graphite planes: sunken rail `#0e0f10`, canvas `#131314`, raised `#28292d`.
- Neutral hairlines instead of borders-plus-fills; one device per element.
- One accent (Electric Blue) reserved for today, selection, primary actions, focus.
- Project colors are data: hue bars, dots, chips — never UI decoration.
- Tabular numerals everywhere time appears.
- Keyboard-complete: `D W M A`, `T`, `J`/`K`, `C`, `⌥T`, `⌘K`, `Del`, `Esc`.

## Colors

The palette pairs neutral graphite surfaces with saturated blue actions and vivid project hues. The default face is dark; a light theme remains
token-complete (canvas `#ffffff`, chrome `#f4f4f5`, text `#18181b`/`#52525b`,
accent `#3858e9`, same project hue families in their light variants).

### Primary

- **Electric Blue** (`#4965e8`, on-accent `#ffffff`): today's date circle, the
  Create/New-task button, primary buttons, selection rings, the focus ring base,
  and focus. Light theme uses `#3858e9`.

### Secondary

- **Now Red** (`#e93850`): exclusively the current-time indicator (2px line +
  gutter dot). Never decorative.
- **Done Green** (`#19d49b`, dark check on the dark theme): completion checkmarks and
  completed affordances — the one retained moment of delight.

### Neutral

- **Sunken Rail** (`#0e0f10`): sidebar; darker than the canvas.
- **Rail Fill** (`#303034`): hover/active fills on the rail (selected nav).
- **Well** (`#1d1e20`): quiet wells on canvas, skeletons, count badges.
- **Raised Plane** (`#28292d`): menus, popovers, dialogs, quick-create,
  month chips.
- **Ink** (`#f5f5f5`): titles, day numbers, event titles (Text 1).
- **Ink Secondary** (`#d0d0d5`): times, secondary labels, counts (Text 2).
- **Ink Tertiary** (`#aaaab3`): disabled, out-of-month day numbers (Text 3).
- **Hairline** (`rgba(255,255,255,0.12)`): grid lines, separators.
- **Hairline Strong** (`rgba(255,255,255,0.20)`): input borders, chip outlines.

### Project hues (data, not decoration)

**Violet** `#bd90ff` · **Blue** `#49b7ff` · **Green** `#12d6a1` ·
**Amber** `#ffac40` · **Rose** `#ff6f91` (dark values; light theme uses the
deeper, high-chroma variants). They appear in task fills, project labels, dots and filter toggles. Text on colored fills uses a high-contrast foreground.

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

The shell pairs a full-height sidebar with a flexible main area:

- **Sidebar** (248px, collapsible to 0): counted
  navigation (Today / Next 7 days / Calendar / All tasks / Inbox,
  36px rows), Projects with `+`, and a bottom row with New task and account controls.
- **Page controls**: sidebar toggle, sync status, shortcuts and theme control are integrated into the workspace headers.
- **View toolbar**: Today button, `‹ ›` chevrons, 22px period label, right-aligned
  `D W M A` switcher and hide-completed.
- **Day view**: 56px time gutter, sticky header + all-day row, 24×56px hour
  rows (half-hour lines at half opacity), now-line on a minute interval,
  initial scroll at 7:00 AM.
- **Calendar week**: seven timed columns with a shared time axis and all-day row; narrow screens scroll horizontally. The separate Next 7 days page offers a seven-column task board and a day-grouped list, with the selected layout in the URL. Board days sit directly on the canvas; compact outlined cards put the task title first and project and schedule details beneath. The board scrolls as one surface, and dragging shows a destination and insertion line. Today is a dated task list.
- **Month view**: six equal Monday-first weeks fit the available viewport; task capacity adapts to row height and remaining tasks open from the overflow control.
- **Agenda**: 840px max-width column, sticky day headers.

Spacing rhythm is 4px-based (4/8/16/24/28/40 constants shared with mobile);
rows breathe 6–8px block-padding, regions 12–16px. Below **760px** the shell
becomes the mobile navigation + compact layouts; below **1050px** the sidebar
starts collapsed.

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
- **Primary:** Electric Blue fill, on-accent text (`#ffffff`) — Create, New task.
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
- **Focus:** caret in Electric Blue; ring outline per the global focus rule.
- **Wells:** search and per-column Add Task use `well` fills inside pills.

### Navigation (sidebar)

- **Rows:** 32px, 16px icon + 13px Text 2 label + count (11px/500; hidden at 0).
  Active = neutral `rail-fill` and Text 1. Project rows show a color dot and task count.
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
- Do use hairlines at exactly 8% (grid) and 14% (controls) white.

### Don't:

- Don't add illustrations or empty-state art — one quiet line + one action.
- Don't introduce a second accent; red is the now-line, green is completion.
- Don't letter-space anything except the 11px uppercase micro-labels.
- Don't put shadows on resting surfaces; lightness steps do that work.
- Don't animate keyboard-initiated actions or view switches.
