---
name: MyActivity
description: A personal planner that is a calendar which happens to hold tasks.
colors:
  canvas: "#131314"
  rail: "#0e0f10"
  rail-fill: "#191a1d"
  well: "#1e1f22"
  raised: "#28292d"
  ink: "#e3e3e3"
  ink-secondary: "#9aa0a6"
  ink-tertiary: "#5f6368"
  accent: "#a8c7fa"
  on-accent: "#072748"
  accent-soft: "#2e3b52"
  hairline: "#ffffff14"
  hairline-strong: "#ffffff24"
  now-line: "#ea4335"
  completion: "#168443"
  destructive: "oklch(0.5551 0.1762 21.65)"
  project-violet: "#a5aef8"
  project-blue: "#4ba3e3"
  project-green: "#57bb8a"
  project-orange: "#f98f5f"
  project-rose: "#ef9189"
typography:
  display:
    fontFamily: "Geist Variable, Geist, sans-serif"
    fontSize: "34px"
    fontWeight: 600
    lineHeight: 1.1
  greeting:
    fontFamily: "Geist Variable, Geist, sans-serif"
    fontSize: "24px"
    fontWeight: 600
    lineHeight: 1.2
  title:
    fontFamily: "Geist Variable, Geist, sans-serif"
    fontSize: "22px"
    fontWeight: 600
    lineHeight: 1.25
  body:
    fontFamily: "Geist Variable, Geist, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Geist Variable, Geist, sans-serif"
    fontSize: "11px"
    fontWeight: 500
    lineHeight: 1.4
rounded:
  chip: "4px"
  block: "6px"
  input: "8px"
  menu: "12px"
  dialog: "16px"
  pill: "9999px"
spacing:
  tight: "4px"
  row: "8px"
  region: "16px"
  group: "24px"
  page: "40px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
    rounded: "{rounded.pill}"
    height: "32px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink-secondary}"
    rounded: "{rounded.pill}"
    height: "32px"
  nav-item:
    backgroundColor: "transparent"
    textColor: "{colors.ink-secondary}"
    rounded: "{rounded.menu}"
    height: "32px"
  nav-item-active:
    backgroundColor: "{colors.rail-fill}"
    textColor: "{colors.ink}"
    rounded: "{rounded.menu}"
    height: "32px"
  month-chip:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.ink}"
    rounded: "{rounded.chip}"
    height: "20px"
  time-block:
    backgroundColor: "{colors.rail-fill}"
    textColor: "{colors.ink}"
    rounded: "{rounded.block}"
  input:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.input}"
    height: "36px"
---

# Design System: MyActivity

## Overview

**Creative North Star: "The Midnight Grid"**

MyActivity's web face is a dark, quiet calendar. Time is spatial: the primary
object on screen is a grid of hours, and every task that has a when lives on it
as a flat block or chip colored only by its project. The chrome around the grid
— a sunken near-black rail holding the account, mini-month, counted navigation
and a single bottom action pill — comes from Any.do's "My Day" framing; the
grid itself, its density, hairlines and type discipline come from Google
Calendar's dark theme. Depth is communicated by lightness steps between three
planes (sunken rail < canvas < raised), never by boxes or shadows. The interface
itself is achromatic; every chromatic color belongs to a project, with two
functional exceptions (the now-line red and completion green).

Restraint is the carry-over from the app's previous identity: Geist Variable,
the green completion with its check-draw animation, the shared spacing/motion
tokens, keyboard-first habits, and a strict no-imagery rule. Empty states are
one quiet line and one action. Nothing bounces; drag is the only rich motion.

**Key characteristics:**
- Three planes by lightness: sunken rail `#0e0f10`, canvas `#131314`, raised `#28292d`.
- Hairlines (8%/14% white) instead of borders-plus-fills; one device per element.
- One accent (Today Blue) reserved for today, selection, primary actions, focus.
- Project colors are data: hue bars, dots, chips — never UI decoration.
- Tabular numerals everywhere time appears.
- Keyboard-complete: `D W M A`, `T`, `J`/`K`, `C`, `⌥T`, `⌘K`, `Del`, `Esc`.

## Colors

The palette is a neutral dark ramp plus one blue accent; color otherwise
belongs to projects. The default face is dark; a GCal-light theme survives
token-complete (canvas `#ffffff`, chrome `#f1f3f4`, text `#3c4043`/`#5f6368`,
accent `#1a73e8`, same project hue families in their light variants).

### Primary
- **Today Blue** (`#a8c7fa`, on-accent `#072748`): today's date circle, the
  Create/New-task pill, primary buttons, selection rings, the focus ring base,
  and the accent period in the greeting. Light theme uses `#1a73e8`.

### Secondary
- **Now Red** (`#ea4335`): exclusively the current-time indicator (2px line +
  gutter dot). Never decorative.
- **Done Green** (`#168443`, check on white): completion checkmarks and
  completed affordances — the one retained moment of delight.

### Neutral
- **Sunken Rail** (`#0e0f10`): sidebar + top bar; darker than the canvas.
- **Rail Fill** (`#191a1d`): hover/active fills on the rail (selected nav).
- **Well** (`#1e1f22`): quiet wells on canvas, skeletons, count badges.
- **Raised Plane** (`#28292d`): menus, popovers, dialogs, quick-create,
  unscheduled panel, month chips.
- **Ink** (`#e3e3e3`): titles, day numbers, event titles (Text 1).
- **Ink Secondary** (`#9aa0a6`): times, secondary labels, counts (Text 2).
- **Ink Tertiary** (`#5f6368`): disabled, out-of-month day numbers (Text 3).
- **Hairline** (`rgba(255,255,255,0.08)`): grid lines, separators.
- **Hairline Strong** (`rgba(255,255,255,0.14)`): input borders, chip outlines.

### Project hues (data, not decoration)
**Violet** `#a5aef8` · **Blue** `#4ba3e3` · **Green** `#57bb8a` ·
**Amber** `#f98f5f` · **Rose** `#ef9189` (dark values; light theme uses the
deeper Google calendar family). They appear as block hue bars, dots, chips and
filter toggles — and nowhere else.

### Named Rules
**The Color-Is-Data Rule.** You can remove every project color and the interface
still makes sense; you can remove the accent from the UI chrome and nothing
loses its meaning. The accent is used on ≤ a handful of elements per screen.

**The One-Device Rule.** An element gets a hairline *or* a fill *or* a shadow —
never two. Depth is a lightness step; shadows are reserved for floating layers.

## Typography

**Font:** Geist Variable (self-hosted via fontsource), with system fallbacks.
Times, day numbers and durations always set `font-variant-numeric: tabular-nums`.

**Character:** small, medium-weight, neutral — hierarchy comes from size,
weight and gray level, never from color. GCal's density without its letterforms.

### Hierarchy
- **Display** (600, 34px/1.1): the date-card day number only (Today header).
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

The shell is a fixed chrome "L" around a flexible main area:

- **Sidebar** (260px, collapsible to 0): account block, mini-month, counted
  navigation (Today / Next 7 days / Calendar / All tasks / Someday / Writing,
  32px rows), Projects with `+`, bottom `＋ New task` pill, Shortcuts hint.
- **Top bar** (48px): hamburger, wordmark, centered search well, sync pill +
  theme toggle.
- **View toolbar**: Today pill, `‹ ›` chevrons, 22px period label, right-aligned
  `D W M A` switcher + Tasks toggle + hide-completed.
- **Day view**: 56px time gutter, sticky header + all-day row, 24×56px hour
  rows (half-hour lines at half opacity), now-line on a minute interval,
  initial scroll at 7:00 AM.
- **Week view**: seven ≥240px card columns, horizontal scroll on narrow ports.
- **Month view**: 6×7 Monday-first cells, ≥76px desktop / 44px compact.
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

Radii map to element scale: dialogs/unscheduled panel **16px**, menus/popovers
and nav rows **12px**, inputs **8px**, event blocks **6px**, chips and all-day
pills **4px**, every button a **pill**. Blocks carry a 3px solid project-hue
bar on the left inside their radius. Grid lines are 1px; only the now-line is
2px. The date card is a 12px-radius hairline-bordered canvas plane.

## Components

### Buttons
- **Shape:** pill (9999px); primary 32px tall, toolbar controls 32px.
- **Primary:** Today Blue fill, on-accent text (`#072748`) — Create, New task.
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
- **Focus:** caret in Today Blue; ring outline per the global focus rule.
- **Wells:** search and per-column Add Task use `well` fills inside pills.

### Navigation (sidebar)
- **Rows:** 32px, 18px icon + 14px Text 2 label + 20px count badge (muted fill,
  11px/500; hidden at 0). Active = `rail-fill`, Text 1, icon tinted Today Blue.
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
