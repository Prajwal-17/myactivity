---
name: MyActivity
description: A personal planner that is a calendar which happens to hold tasks.
colors:
  canvas: '#191d27'
  rail: '#121620'
  rail-fill: '#2a3040'
  well: '#222837'
  raised: '#292f3d'
  ink: '#f6f8ff'
  ink-secondary: '#c5d0e2'
  ink-tertiary: '#a2b0c6'
  accent: '#3857df'
  on-accent: '#ffffff'
  accent-soft: '#263d82'
  hairline: '#ffffff14'
  hairline-strong: '#ffffff24'
  now-line: '#e93850'
  completion: '#19d49b'
  destructive: 'oklch(0.5551 0.1762 21.65)'
  project-violet: '#b08aff'
  project-blue: '#419bff'
  project-green: '#20d79b'
  project-orange: '#ff9b3d'
  project-rose: '#ff5b95'
typography:
  display:
    fontFamily: 'Geist Variable, Geist, sans-serif'
    fontSize: '34px'
    fontWeight: 600
    lineHeight: 1.1
  greeting:
    fontFamily: 'Geist Variable, Geist, sans-serif'
    fontSize: '24px'
    fontWeight: 600
    lineHeight: 1.2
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
  input: '8px'
  menu: '12px'
  dialog: '16px'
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
— a sunken graphite rail holding the account, mini-month, counted navigation
and a compact bottom action row — comes from Any.do's "My Day" framing; the
grid keeps its compact calendar density, hairlines and type discipline. Depth is communicated by lightness steps between three
planes (sunken rail < canvas < raised), never by boxes or shadows. Electric blue anchors actions and selection, while vivid project hues and status colors make a dense schedule easier to scan.

Restraint is the carry-over from the app's previous identity: Geist Variable,
the green completion with its check-draw animation, the shared spacing/motion
tokens, keyboard-first habits, and a strict no-imagery rule. Empty states are
one quiet line and one action. Nothing bounces; drag is the only rich motion.

**Key characteristics:**

- Three planes by lightness: sunken rail `#121620`, canvas `#191d27`, raised `#292f3d`.
- Hairlines (8%/14% white) instead of borders-plus-fills; one device per element.
- One accent (Electric Blue) reserved for today, selection, primary actions, focus.
- Project colors are data: hue bars, dots, chips — never UI decoration.
- Tabular numerals everywhere time appears.
- Keyboard-complete: `D W M A`, `T`, `J`/`K`, `C`, `⌥T`, `⌘K`, `Del`, `Esc`.

## Colors

The palette pairs soft graphite, subtly cool surfaces with saturated blue actions and vivid project hues. The default face is dark; a light theme remains
token-complete (canvas `#ffffff`, chrome `#f2f5fc`, text `#101524`/`#4b5770`,
accent `#3858e9`, same project hue families in their light variants).

### Primary

- **Electric Blue** (`#3857df`, on-accent `#ffffff`): today's date circle, the
  Create/New-task button, primary buttons, selection rings, the focus ring base,
  and the accent period in the greeting. Light theme uses `#3858e9`.

### Secondary

- **Now Red** (`#e93850`): exclusively the current-time indicator (2px line +
  gutter dot). Never decorative.
- **Done Green** (`#19d49b`, dark check on the dark theme): completion checkmarks and
  completed affordances — the one retained moment of delight.

### Neutral

- **Sunken Rail** (`#121620`): sidebar; darker than the canvas.
- **Rail Fill** (`#2a3040`): hover/active fills on the rail (selected nav).
- **Well** (`#222837`): quiet wells on canvas, skeletons, count badges.
- **Raised Plane** (`#292f3d`): menus, popovers, dialogs, quick-create,
  month chips.
- **Ink** (`#f6f8ff`): titles, day numbers, event titles (Text 1).
- **Ink Secondary** (`#c5d0e2`): times, secondary labels, counts (Text 2).
- **Ink Tertiary** (`#a2b0c6`): disabled, out-of-month day numbers (Text 3).
- **Hairline** (`rgba(255,255,255,0.08)`): grid lines, separators.
- **Hairline Strong** (`rgba(255,255,255,0.14)`): input borders, chip outlines.

### Project hues (data, not decoration)

**Violet** `#b08aff` · **Blue** `#419bff` · **Green** `#20d79b` ·
**Amber** `#ff9b3d` · **Rose** `#ff5b95` (dark values; light theme uses the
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

- **Greeting** (600, 24px/1.2): "Good afternoon." on the Today header only —
  the app's one display-size moment.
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
everything; larger sizes exist only for the Today header's two moments.

## Layout

The shell pairs a full-height sidebar with a flexible main area:

- **Sidebar** (260px, collapsible to 0): mini-month, counted
  navigation (Today / Next 7 days / Calendar / All tasks / Someday / Writing,
  36px rows), Projects with `+`, and a bottom row with New task and account controls.
- **Page controls**: sidebar toggle, sync status, shortcuts and theme control are integrated into the workspace headers.
- **View toolbar**: Today button, `‹ ›` chevrons, 22px period label, right-aligned
  `D W M A` switcher and hide-completed.
- **Day view**: 56px time gutter, sticky header + all-day row, 24×56px hour
  rows (half-hour lines at half opacity), now-line on a minute interval,
  initial scroll at 7:00 AM.
- **Calendar week**: seven timed columns with a shared time axis and all-day row; narrow screens scroll horizontally. The separate Next 7 days page keeps the seven task-card columns. Today is a dated task list.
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

Radii map to element scale: dialogs **16px**, menus/popovers
and nav rows **12px**, inputs **8px**, event blocks **6px**, chips and all-day
pills **4px**, and shared buttons **8px**. Blocks carry a 3px solid project-hue
bar on the left inside their radius. Grid lines are 1px; only the now-line is
2px.

## Components

### Buttons

- **Shape:** rounded rectangles (8px); toolbar controls are 32px tall.
- **Primary:** Electric Blue fill, on-accent text (`#ffffff`) — Create, New task.
- **Ghost/quiet:** transparent on their plane, Text 2, `rail-fill`/`accent`
  hover fills; press feedback `scale(0.97)` 120ms ease-out.
- **Focus:** 2px `--ring` outline at 2px offset, visible on all three planes.

### Time blocks (signature)

- **Shape:** 6px radius, absolutely positioned; overlap packs into equal lanes.
- **Anatomy:** 3px hue bar, 12px one-line title, 11px time on ≥45-min blocks,
  subtask count chip; completed = strikethrough + 40% opacity.
- **States:** hover `rail-fill`; selected = 26% project fill + full-strength
  outline; dragged = lift (`capture` shadow + scale 1.02, 0ms).

### Month chips / all-day pills

- **Shape:** 4px radius; 20px chip height (all-day pills fully rounded, 4px).
- **Anatomy:** raised plane, checkbox circle + 12px title; timed chips carry an
  11px "2 PM" prefix; month chips lead with an 8px project dot.

### Inputs

- **Style:** 8px radius, transparent fill, hairline-strong border, 13–14px.
- **Focus:** caret in Electric Blue; ring outline per the global focus rule.
- **Wells:** search and per-column Add Task use `well` fills inside pills.

### Navigation (sidebar)

- **Rows:** 32px, 18px icon + 14px Text 2 label + 20px count badge (muted fill,
  11px/500; hidden at 0). Active = `rail-fill`, Text 1, icon tinted Electric Blue.
- **Projects:** 10px hue dot rows; hover reveals the visibility checkbox.

### Popovers / dialogs

- 12px/16px radius on `raised`, `floating` shadow, 150–200ms fade+scale from
  the trigger origin; keyboard-opened quick-create skips the animation.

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
