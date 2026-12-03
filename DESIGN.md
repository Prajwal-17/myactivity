# MyActivity web design specification

## 1. Reference observations

### Evidence and capture index

Observed 2 Dec 2026 in Chromium at 1× device pixel ratio. The phone pass used
a 390 × 844 CSS viewport with browser pointer and keyboard input. The saved
PNGs match the viewport dimensions. **Measured** values are CSS pixels from
`getBoundingClientRect()` or resolved styles from `getComputedStyle()`.
**Image estimate** refers to a value inferred from raster pixels. The Done
Bear app rendered light even though the browser reported a dark system
preference. The Things comparison has its own Light and Dark controls.

Sources used in the index are [Done Bear's public playground](https://donebear.com/playground/today)
and [Cultured Code's Night and Day comparison](https://culturedcode.com/things/blog/2018/09/night-and-day/).
Capture files are in
`/home/prajwal/.t3/userdata/browser-artifacts/myactivity-design-2026-12-02/`.
Done Bear interactions took place inside the guest demo.

| Capture (.png)                  | Source and route                               | Viewport   | Theme | Observed state                                                                                                                                                     |
| ------------------------------- | ---------------------------------------------- | ---------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `db-desktop-today`              | Done Bear /playground/today                    | 1440 × 900 | Light | Six open rows and “1 done today.” Check phone editing, Review the reference layout, two Untitled tasks, Call the dentist back, and Pack for Saturday.              |
| `db-desktop-open`               | Done Bear /playground/today                    | 1440 × 900 | Light | Pack for Saturday expanded, one-line description, Waiting on label, Today schedule, deadline, project and task actions.                                            |
| `db-desktop-date`               | Done Bear /playground/today                    | 1440 × 900 | Light | Same editor with When open above the Today trigger. The Today shortcut shows a check and Wed 2 Dec is marked with a star.                                          |
| `db-desktop-add`                | Done Bear /playground/today                    | 1440 × 900 | Light | New task at the top, title focused with “Reference study — desktop” entered. Today preselected, count now seven.                                                   |
| `db-desktop-actions`            | Done Bear /playground/today                    | 1440 × 900 | Light | Added row collapsed in the list. Footer More actions menu contains Select, Copy link, Copy as prompt, Paste.                                                       |
| `db-desktop-find`               | Done Bear /playground/today                    | 1440 × 900 | Light | Quick Find open with input focused and Inbox highlighted in Quick access.                                                                                          |
| `db-desktop-upcoming`           | Done Bear /playground/upcoming                 | 1440 × 900 | Light | Initially empty, with a faint calendar glyph beneath the heading.                                                                                                  |
| `db-desktop-project`            | Done Bear /playground/project/website-redesign | 1440 × 900 | Light | Website Redesign, description and Product team, Pack for Saturday, empty Design and Content sections.                                                              |
| `db-phone-today`                | Done Bear /playground/today                    | 390 × 844  | Light | The six original open rows plus the desktop-added task, with the demo signup prompt now taking two lines.                                                          |
| `db-phone-open`                 | Done Bear /playground/today                    | 390 × 844  | Light | Same existing task expanded, icons wrapped to a lower editor row, project link below panel.                                                                        |
| `db-phone-date`                 | Done Bear /playground/today                    | 390 × 844  | Light | Same task with the centered When dialog over a blurred backdrop, Today selected.                                                                                   |
| `db-phone-add`                  | Done Bear /playground/today                    | 390 × 844  | Light | New top row expanded with the focused title “Reference study — phone” and Today preselected.                                                                       |
| `db-phone-nav`                  | Done Bear /playground/today                    | 390 × 844  | Light | Back chevron opened Sidebar after assigning the new task to Fri 4 Dec. Sidebar fills the width, Upcoming count is one, editor actions still visible at the bottom. |
| `db-phone-upcoming`             | Done Bear /playground/upcoming                 | 390 × 844  | Light | Friday group with Reference study — phone. The pointer is over the row.                                                                                            |
| `db-desktop-upcoming-populated` | Done Bear /playground/upcoming                 | 1440 × 900 | Light | Same Friday group and one ordinary task row.                                                                                                                       |
| `db-phone-project`              | Done Bear /playground/project/website-redesign | 390 × 844  | Light | Same project and task as desktop, with Design and Content headings stacked below.                                                                                  |
| `things-light`                  | Cultured Code Night and Day                    | 1440 × 900 | Light | Light selected. Today behind the Vacation in Rome project, with Book flights selected.                                                                             |
| `things-dark`                   | Cultured Code Night and Day                    | 1440 × 900 | Dark  | Dark selected on the same comparison, with the same lists and row selection.                                                                                       |

### Done Bear layout and type

| Element           | Measured at 1440 × 900                                                                                                                                                                            | Measured at 390 × 844                                                                                                                                                                                                                     |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shell             | Rail spans x0–255, followed by a 1 px divider. Main begins x256. Sticky top bar is 56 px high with the guest entry controls at right.                                                             | Main is viewport-width. Sticky top bar is 72 px high in the captured two-line guest state. Back chevron button is 40 × 40 at x8/y16.                                                                                                      |
| Task column       | 904 px at x396, with 140 px on either side inside main. Header starts y72. Heading, count and checkbox column begin at x412.                                                                      | Full 390 px outer width. Heading, count and checkbox column begin at x16. Header starts y88.                                                                                                                                              |
| Heading and count | Inter. Today is 24/24 px, 600. Its 24 px star and title are 8 px apart. Filter is 28 × 28 on the right. Count 14/20 px, 400, at y116.                                                             | Same type and icon scale. Title starts x48, filter x346, count y132.                                                                                                                                                                      |
| Task rows         | List starts y168. Rows inset 8 px within list, then padded 4 px vertically and 8 px horizontally. Single-line rows 32 px tall on 36 px pitch. Project metadata raises Pack for Saturday to 44 px. | List starts y184. Same 32/36 px rhythm and 44 px project row. First row x8/y186.                                                                                                                                                          |
| Row alignment     | Checkbox x412 at 14 × 14, centered against first 24 px text line. Title starts x434, 8 px after checkbox. Titles 16/24 px, 400. Project metadata has a 12 px line box, aligned under title.       | Checkbox x16 at 16 × 16. Title starts x40. Metadata retains the title start.                                                                                                                                                              |
| Navigation        | Link box 239 × 32 at x8. Text 14/20 px, 500. Padding 8 px, gap 8 px, radius 10 px. Main destinations first, then team and project groups.                                                         | Back chevron opens a 390 px-wide navigation dialog. Main translates right by 390 px. Nav links 366 × 48 at x12, 16/22.86 px, 500, with 8 × 12 px padding and a 7 px gap. Sidebar takes focus. Projects are below the fold in the capture. |
| Action area       | Fixed footer x256/y859, 41 px high with 1 px top rule, 4 × 8 px padding. Four centered 200 × 32 buttons 4 px apart, 20 px icons. Actions are New task, Quick find, Ask Done Bear, More actions.   | Equal-width buttons, about 91 × 32, in same 41 px bar at y803. During edit, both sizes swap to Move to trash, Move, More actions. Phone targets become about 122 × 32.                                                                    |

A desktop rail icon is **image-estimated** at about 14 px. Phone destination
icons are **image-estimated** at 20–22 px. Row metadata includes small note,
tag and attachment symbols and colored deadline text. Today fits above the
list as a heading and a single completed-count link. There is no visible week
strip in the captured reference.

Opening Pack for Saturday replaces the row in normal flow. The full-column
editor is 904 × 183 px at x396/y368 on desktop and 390 × 217 px at x0/y420
on phone once settled. A 20 px vertical wrapper inset opens space around the
panel and a project link sits below it. Earlier rows and the heading retain
their positions. The task title stays aligned with its resting title column.
Desktop tools share the bottom schedule line, while phone tools wrap below
the schedule. Focus initially goes to the editor container. A second
click on the title puts the caret in its textarea. The list stays visible
and undimmed. A click on blank workspace collapsed the desktop editor.

New task inserts an open row above the existing tasks, shifts them down,
preselects Today and focuses the empty title at caret position 0 at both
sizes. Typing followed by Enter on desktop collapsed the editor and retained
the title in the list. On phone the newly titled task persisted with the
selected Friday date after navigating to Upcoming. No Save or Cancel control
was visible in these editors. On both sizes the schedule trigger opens
When, with Today, This Evening, a four-week date grid, Someday, Add Reminder
and Anytime. Today has a check at the right and its calendar day uses a star.
Picker focus goes to Close. Desktop Escape restored focus to the Today
trigger. Phone Escape closed the picker. There was no onscreen keyboard in
the desktop-browser phone capture.

Upcoming uses the same heading, filter, list alignment and footer. The
populated Friday heading is 16/16 px, 700, with −0.4 px tracking. It sits
at y156 on desktop and y172 on phone, with a thin rule under it and the
first task starting 31 px below the top of the heading. The project uses a
progress ring, name, description, team, a task list and plain section rules.
On the phone, the project task uses a 44 px row and a 16 px schedule glyph
between the checkbox and title, matching the desktop project's extra glyph
slot.

### Things 3 appearance

The comparison displays two 1620 × 1012 JPEGs at 900 × 562 CSS px in the
article. It shows the same desktop Today and project hierarchy in both
modes, including a This Evening group under the daytime rows. Light has a
cool pale sidebar, white list and project surfaces, gray secondary text, and
a pale blue selected task. Dark has a darker graphite sidebar, a slightly
brighter list, nearly white primary text, subdued gray metadata and
checkboxes, and a deeper blue selected task. Small semantic icons retain
recognizable colors in both modes.

Representative **image estimates** from flat parts of the article
capture in light/dark order are rail `#f5f6f8` / `#1d1e22`, list
`#ffffff` / `#26272b`, project `#ffffff` / `#242529`,
selected project task `#cee2fd` / `#274174`. The comparison assets are
compressed raster images of the macOS app. Native font metrics, CSS values,
focus, press, editor and date-picker behavior are inaccessible in this
comparison. [Light comparison asset](https://culturedcode.com/frozen/2018/09/things-mojave-1-light-small-50.jpg) ·
[Dark comparison asset](https://culturedcode.com/frozen/2018/09/things-mojave-1-dark-small-55.jpg)

## 2. Component finish

### Done Bear light, live

Common measured colors, converted to hex where applicable, are main
`#fbfaf9`, text `#161513`, muted `#6d6a64`, surface white and hover
fill `#eeedea`. The rail samples as `#f5f4f2` from the screenshot.
Its active destination uses `#e5e4e1` fill and `#1b1a18` text.

| Component               | Measured surface and states                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Text button             | Start free is transparent with muted text. Keep this list is `#24221e` on `#faf9f7`. Both 32 px high, 14/20 px at 500, 10 px radius and 10 px horizontal padding. Both have a transparent 1 px border and no inner highlight or outer shadow.                                                                                                                                                                                                                           |
| Icon button             | Footer controls have a transparent fill and border, `#161513` icons, 10 px radius, zero padding and no shadow. New task hover resolves to `#eeedea`. A 20 px icon sits inside the 200 × 32 desktop or 91 × 32 phone hit box. Filter is a 28 px circle with `#eeedea` fill and dark icon, with an approximately 14 px glyph by image estimate.                                                                                                                           |
| Inputs                  | Inline title and description are transparent, borderless and shadowless, with dark text. Title is 16/24 px, 400, in a 44 px one-line textarea with 16 px top and 4 px bottom padding. Description is 14/21 px, 400, with 40 px left and 16 px right/bottom padding on its wrapper. A caret was visible after click or New task. Quick Find uses a separate 40 px transparent input with 14/20 px text and a divider below the search row.                               |
| Checkbox                | The 14/16 px visual is transparent with a 1 px `#c1beb8` stroke on a pseudo-element and 3 px radius. No shadow. A hit pseudo-element reaches 8 px above, below and to the left, yielding nominal hit geometry of 22 × 30 px desktop and 24 × 32 px phone before clipping. The visual's checked layer resolves to `#2563eb`. Clicking the Friday checkbox changed its accessible checked state. The inner glyph box is 13 × 9 px desktop and 15 × 10 px phone.           |
| Task row                | Transparent and borderless at rest, 12 px radius, 4 × 8 px padding and 8 px gap. Hover resolves to `oklab(0.918562 0.000241369 0.00448769 / .5)`. Title and checkbox have separate targets. Opening replaces the row with the editable surface.                                                                                                                                                                                                                         |
| Inline editor           | White, 16 px radius, zero physical border, 16 px horizontal title shell padding. The shadow layer uses a 1 px spread outline, a close contact shadow, increasingly diffuse outer shadows and a faint bottom-edge inset.                                                                                                                                                                                                                                                 |
| Desktop floating picker | White 320 × 500 px panel at x534/y9 for the captured anchor. Opens beside and above the trigger with no visible overlay; no list reflow. 16 px radius and zero physical border. A 312 × 36 px quick row uses 14/20 px text, 6 × 8 px padding, 8 px gap, transparent border and 10 px radius. Date targets are about 42 × 36 px. Selection is the Today text and a trailing check. Anytime has a neutral fill.                                                           |
| More actions menu       | 192 × 120 px, x1062/y736, above the footer trigger. Items 184 × 28 with 4 px around the group. White, rounded and faintly outlined with a soft outer shadow by image estimate. The trigger fills on hover and expanded. Focus enters the menu.                                                                                                                                                                                                                          |
| Dialog                  | Quick Find is centered at 448 × 328 px, main-colored fill and 16 px radius. Phone When is centered at 352 × 580 at x19/y132, same radius and fill. Both use a 1 px outer ring at 10% and a viewport overlay of black at 10% with 4 px blur. Phone When quick rows are 344 × 44 px at 16/24 px and date targets about 47 × 44 px. Close grows from 36 to 44 px. Quick Find highlights the initial 440 × 32 px result using `#eeedea`, 8 px radius, and 6 × 8 px padding. |

The editor shadow layers below retain the measured offsets and spread.
They sit behind the white editor content.

```css
/* Done Bear editor shadow layer, color rgb(46 44 41 / alpha) */
0 0 0 1px      /* .04 outline */
0 1px 1px .5px /* .04 contact */
0 3px 3px -1.5px /* .02 */
0 6px 6px -3px   /* .04 */
0 12px 12px -6px /* .04 */
0 24px 24px -12px /* .04 */
0 48px 48px -24px /* .04 */
0 96px 96px -32px /* .06 */
inset 0 -1px 1px -.5px /* .06 bottom shade */
```

The desktop When picker uses five outer layers in
`oklch(0.255 0.015 62 / alpha)`. They are
`0 24px 40px -12px` at .08, `0 16px 28px -8px` at .04,
`0 4px 6px -2px` at .04, `0 0 2px` at .04 and a 1 px spread ring
at .04. No inner highlight. The phone picker and Quick Find only resolved
an outer 1 px ring for their panel shadow.

Tab put Filter in `:focus-visible` but its resolved outline style was
`none` and its ring transparent at the sampled moment. The checkable
control exposed a focus-visible ring rule on its inner visual. The
comparison provides no reliable image of that ring. Momentary pointer-down
finish, disabled variants and multi-select row styling were inaccessible or
unmeasured in the captured states. MyActivity's specifications for those
states below are proposals.

## 3. MyActivity design decisions

Use Done Bear's progression from heading to task titles to contextual
controls. Use the relative surface steps seen in Things across appearances.
MyActivity's workspace uses flat rows, a narrower reading column, a warm
off-white and graphite palette, Inter and a small lime commit action. Put
creation in the top action area and reserve elevation for the inline editor,
a primary button and floating controls.

### Existing behavior and implementation anchors

- The current workspace defaults to the Week surface at `/week` and also
  has `/someday`, project routes and account routes. Today will be a separate
  `/today` list over the same task data. Route new workspace entry there and
  preserve explicit `/week?date=…&layout=…` deep links to week tools. Keep
  internal sign-in return URLs and account isolation working.
  [Router](apps/web/src/main.tsx) · [Route helpers](apps/web/src/features/workspace/routes.ts) ·
  [Workspace](apps/web/src/features/workspace/Workspace.tsx)
- The old workspace renders the main task editor in `AppDialog` and offers
  a separate inline composer on some desktop lists. Use one inline form
  layout across editing and creation, preserving the existing action
  semantics. Keep title/URL helpers, plain notes, existing Markdown content
  and optional Preview, project, scheduling, subtasks, attachments and the
  row actions for reschedule and delete. Put lower-frequency actions under
  More. Keep Alt+N, Ctrl/⌘+Enter, arrow navigation, keyboard drag, Undo,
  local-first rendering and durable save/retry behavior.
  [TaskEditor](apps/web/src/components/TaskEditor.tsx) ·
  [TaskComposer](apps/web/src/components/TaskComposer.tsx) ·
  [TaskRow](apps/web/src/components/TaskRow.tsx) ·
  [TaskSchedule](apps/web/src/components/TaskSchedule.tsx) ·
  [Shortcuts](apps/web/src/features/workspace/useWorkspaceShortcuts.ts)
- Preserve task IDs, parent-child relationships, ordered moves, project
  assignment and the shared date keys. A failed save keeps the draft and
  exposes the existing retry path. A locally queued save closes on local
  acceptance and uses existing sync status for pending writes.
  [Task contract](packages/shared/src/domain/types.ts) ·
  [Hierarchy rules](packages/shared/src/domain/task-hierarchy.ts) ·
  [Workspace store](apps/web/src/store.ts)

### Proposed CSS values

These values are MyActivity targets. Put chromatic CSS sources in
[`tokens.css`](packages/shared/src/design-tokens/styles/tokens.css) and use
web-scoped tokens for workspace-specific values where a shared override
would change native colors. Run the shared token generator when authoring
shared palette changes. Map existing shadcn semantic variables and expose
web metrics, motion and elevations through
[`globals.css`](apps/web/src/app/globals.css). Use these values through
variants and semantic aliases in the local primitives.

| CSS role                                                | Light                 | Dark                  |
| ------------------------------------------------------- | --------------------- | --------------------- |
| `--background` task canvas                              | `#f8f8f4`             | `#232522`             |
| `--sidebar` navigation                                  | `#eeefea`             | `#1b1d1a`             |
| `--card` inline editor, standard field                  | `#fefefa`             | `#2b2e29`             |
| `--popover` floating UI and dialog                      | `#fffffc`             | `#31342e`             |
| `--foreground` titles and controls                      | `#242720`             | `#eef0e9`             |
| `--muted-foreground` metadata, placeholder, quiet icon  | `#5e6358`             | `#b5baaf`             |
| `--border` separators and surface outlines              | `#dcded5`             | `#43473e`             |
| `--control-border` meaningful input and checkbox edge   | `#818677`             | `#858a7d`             |
| `--task-hover` quiet hover                              | `#eeefe8`             | `#2d302a`             |
| `--secondary` soft button rest                          | `#e9ebe3`             | `#393d35`             |
| `--accent` neutral press                                | `#dfe2d7`             | `#454b3f`             |
| `--primary` action and selected calendar day            | `#bbd34d`             | `#b8cf50`             |
| `--primary-hover` / proposed `--primary-press`          | `#b2ca42` / `#a7bf39` | `#c3da60` / `#a8bf43` |
| `--primary-foreground` lime button ink and icon         | `#253000`             | `#253000`             |
| `--primary-text` accent ink on neutral                  | `#506000`             | `#c5d976`             |
| `--primary-soft` selected nav, chip or drop destination | `#e8edce`             | `#3a4526`             |
| `--ring` keyboard focus                                 | `#627400`             | `#c6df67`             |
| `--completion` / `--completion-foreground`              | `#247442` / `#ffffff` | `#75c98b` / `#18291d` |
| `--destructive` / ink over it                           | `#a32b33` / `#ffffff` | `#ff9b9c` / `#401419` |
| Proposed danger text / tint                             | `#97282f` / `#f5e3e3` | `#ffb0b1` / `#4b3030` |
| Proposed disabled ink / fill                            | `#777a71` / `#edeee8` | `#9b9e95` / `#363932` |
| `--overlay` true modal scrim                            | `rgb(25 29 21 / .30)` | `rgb(8 10 7 / .58)`   |

Selected nav uses primary-soft with primary-text, with a 2 px inset leading
marker and `aria-current="page"`. Project identity uses the existing five
`--project-*` hues for a small dot and text. Test those pairings against
the new light and dark canvases, especially on selected and hovered rows.
Keep project names legible without color. Today lends an accent to its
icon, Evening uses the muted icon color, and completion uses green. Provide
Light, Dark and System through the existing theme control and use the
same semantic roles inside portaled menus and dialogs.

| Type role                             | Proposed CSS                                                                                |
| ------------------------------------- | ------------------------------------------------------------------------------------------- |
| Family                                | Bundled Inter Variable stack, optical sizing auto                                           |
| Page h1                               | Desktop 28/34 px, 650, −.7 px tracking. Phone 26/32 px, 650, −.6 px                         |
| Group heading                         | 14/20 px, 600                                                                               |
| Task title                            | 15/22 px, 450 desktop. 16/24 px, 450 phone                                                  |
| Note, form label, control, navigation | 14/20 px. Note 400, label 500, button and navigation 550. Editable fields 16/24 px on phone |
| Metadata and status                   | 12/16 px, 400, tabular numerals for dates, counts and times                                 |

Use rem equivalents at a 16 px root. Spacing scale in CSS pixels is
4, 8, 12, 16, 24, 32, 40, 48. Radii are 4 px checkbox, 8 px row and
button, 12 px inline editor, 14 px popover and 16 px modal. Use a full
radius for project dots. Use a 1 px stroke on controls that depend on a
boundary and a 1 px divider to separate groups. Resting rows have no grid of
row dividers.

| Elevation                     | Inner finish, light / dark                                                      | Outer shadows, light / dark                                                                                                             |
| ----------------------------- | ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Raised primary                | `inset 0 1px 0 rgb(255 255 255 / .44)` / `inset 0 1px 0 rgb(255 255 255 / .28)` | `0 1px 2px rgb(25 32 12 / .18)` / `0 1px 2px rgb(0 0 0 / .46)`                                                                          |
| Inline editor                 | 1 px border and no inset shadow in either theme                                 | `0 1px 2px rgb(26 34 20 / .07), 0 5px 16px -8px rgb(26 34 20 / .16)` / `0 1px 2px rgb(0 0 0 / .25), 0 6px 18px -8px rgb(0 0 0 / .38)`   |
| Floating menu, picker, dialog | 1 px border and no inset shadow in either theme                                 | `0 2px 4px rgb(26 34 20 / .08), 0 12px 28px -8px rgb(26 34 20 / .20)` / `0 2px 4px rgb(0 0 0 / .28), 0 12px 28px -8px rgb(0 0 0 / .56)` |

Keyboard focus uses a 2 px solid ring with 2 px offset, via shared
`focus-visible` rules. Draw the ring around the actual target, except
visible checkbox focus follows the painted square. Keep focus distinct from
hover, selection and validation. Target WCAG AA contrast for normal text
and at least 3:1 for essential control boundaries and focus indicators.
The proposed foreground/canvas pairs are 14.2:1 and 13.5:1 for light and
dark. Muted text over card is 6.1:1 and 7.0:1. Control border over card is
3.7:1 and 3.9:1. On raised lime, pair the focus ring with a 2 px
surface-colored gap.
Hover responds only where the pointer supports it. Use 120 ms for
fill/color/shadow, 160 ms for inline reveal, and 160 ms for float-in with
opacity and max 4 px positional travel, all
`cubic-bezier(.2, .8, .2, 1)`. Press updates fill and flattens the raised
button's outer shadow, keeping dimensions stable. Reduced motion makes
reveals and focus restoration immediate.

### Shared components and ownership

Paths in this table are relative to `apps/web/src/components/`. Shared
primitives own heights, padding, gap, radius, color and state recipes.
Feature components choose their variant, label and position.

| Owner                                                                        | Default, variants and use                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ui/button.tsx` text buttons                                                 | Default is raised lime for Add task, Save changes and Create task. Height 36 px, min 44 px on phone, padding 0 12 px, gap 6 px, 8 px radius, 14/20 px at 550, 16 px icon, 1 px transparent border. Primary uses the inner highlight and color/shadow changes above. Secondary uses the neutral fill and accent for hover/press, no shadow. Outline uses card fill and control border for bounded form actions. Ghost has transparent fill and border, foreground or muted ink, quiet hover then accent press. Use for Cancel and routine chrome. Destructive filled is for confirmation, with dark-mode ink defined above. Destructive menu action uses danger ink/tint. Link for inline text destinations. Disabled replaces fill/ink with disabled roles, removes shadow and suppresses hover/press. Pending keeps the slot and width, sets busy/disabled, and uses a short status label. |
| `ui/button.tsx` icon buttons                                                 | Default ghost icon is 32 × 32 desktop with a 16 px glyph, 44 × 44 phone with an 18 px glyph. Circle variant is reserved for project swatches through the project form. Compact 28 × 28 desktop only for adjacent low-emphasis menu/chrome controls. Selected or open uses accent fill and foreground icon. Use independent accessible names, visible focus and desktop tooltips for icon-only actions.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `ui/button.tsx`, `ui/badge.tsx` chips and badge                              | Date, time and project triggers are one neutral chip variant of Button. 32 px desktop or 44 px phone, padding 0 10 px, 6 px gap, 8 px radius, muted ink and 14 px icon. Open/selected uses primary-soft and primary-text, with a separate clear action where needed. Passive project and count badges are transparent text, 12/16 px, with optional 6 px dot.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `ui/input.tsx`, `ui/textarea.tsx`, `ui/label.tsx`                            | The default bordered field has 36 px height, 10 px horizontal padding, 8 px radius, card fill, control-border stroke and foreground text. Textarea starts at 64 px and grows. Hover moves the stroke toward foreground. `aria-invalid` applies a danger stroke and nearby error text. The inline variant uses transparent fill, a transparent 1 px border, no shadow, and 4 px vertical/0 horizontal padding. On focus it shows the caret plus shared ring. Disabled uses disabled ink/fill with a persistent label. Phone text input is at least 16 px and primary inputs have 44 px min-height.                                                                                                                                                                                                                                                                                           |
| `ui/checkbox.tsx`                                                            | Default completion mark is 16 × 16 with 4 px radius, transparent fill, 1 px control-border, no shadow. Its button box is 32 × 32 or 44 × 44 on phone. Hover uses task-hover, press uses accent, checked uses green and a 12 px check glyph. Checked hover/press preserves the mark and shifts the fill via 8%/14% foreground blend. Disabled retains state and uses disabled tones. Keep Radix checked/disabled/form semantics, keyboard Space and independent hit areas for checkbox and row.                                                                                                                                                                                                                                                                                                                                                                                              |
| `TaskRow.tsx`, `SubtaskList.tsx`, `TaskActions.tsx`                          | Flat row with 40 px minimum desktop, 48 px phone, 8 px internal padding to the right of the checkbox rail, 4 px vertical gap allowance, 8 px radius and no shadow. Add one 16 px metadata line when needed. Wrap titles at narrow widths. Hover fills task-hover, press fills accent, explicit selection uses primary-soft. Completed uses green plus muted struck-through text. Use a 24 px desktop / 20 px phone indent for child rows, a 1 px guide only through visible children, and a distinctly named expand/collapse target. Desktop hover and keyboard focus can reveal secondary actions; phone exposes the action button without hover. Keep one content geometry for Today, Upcoming and projects. Compact board rows inherit these state and alignment recipes.                                                                                                                |
| `TaskEditor.tsx`, `TaskComposer.tsx`                                         | One shared inline form surface for an existing task and new draft. Card fill, 1 px border, 12 px radius, editor elevation, 12 px block and trailing padding. Reuse the resting checkbox and title tracks for the leading inset. Title and note start in the resting title lane. Use 8 px between title and notes, 12 px before scheduling, children and actions. Show a simple auto-growing Notes textarea, date/Evening and project, optional subtasks, and Cancel plus Save changes/Create task. Put Attachments, Preview, copy, duplicate and delete in contextual actions as appropriate while keeping existing data reachable. Pending/error/invalid stays in place.                                                                                                                                                                                                                   |
| `ui/popover.tsx`, `ui/calendar.tsx`, `ui/dropdown-menu.tsx`, `ui/select.tsx` | Floating fill, 1 px border, 14 px radius, float elevation. Default popover padding 12 px, menu padding 4 px. Menu items 32 px desktop/44 px phone, 8 px sides and 8 px radius. Hover or keyboard highlight uses task-hover, selected adds a trailing check and `aria-selected` or checked semantics as applicable. Disabled items use disabled ink and skip activation. Keep Radix portals, collision handling, trigger anchoring, open states, keyboard navigation and Escape restoration. Calendar owns tab stop, arrow movement, weekday rhythm and day states.                                                                                                                                                                                                                                                                                                                          |
| `DatePicker.tsx`, `TimePicker.tsx`, `TaskSchedule.tsx`, `ProjectPicker.tsx`  | Compose shared chips and overlays. Date picker panels are 320 px desktop and `min(352px, calc(100vw - 32px))` phone, anchored 8 px away, with 12 px desktop / 16 px phone collision padding. Title “Schedule,” quick rows Today and This evening, month and year with prev/next, month grid, Evening for the selected date, exact time and Clear date. Grid cells share equal tracks with 36 px target height desktop and 44 px phone. Width fits 44 px per target at 390 px and can shrink at narrower widths. Selected date uses lime with dark ink, today's date has a 4 px accent dot, and keyboard focus uses the shared ring. No scrim for either size.                                                                                                                                                                                                                               |
| `ui/dialog.tsx`, `ui/alert-dialog.tsx`, `ui/sheet.tsx`, `AppDialog.tsx`      | Modal only for discrete decisions and tools such as destructive confirmation, project settings, attachments preview, Quick Find and shortcuts. Dialog: float surface, 16 px radius, 1 px border, 20 px padding, up to 440 px desktop or viewport minus 32 px on phone, defined scrim without blur. Use a shared 16 px gap before actions. Compact confirmations prioritize safe initial focus. Sheet is the small-screen navigation or appropriate settings variant, with 16 px padding, safe-area insets and the same surface treatment. Preserve accessible title/description, focus trap where modal, modal announcements and restoration.                                                                                                                                                                                                                                               |

Date picker opens focused on the selected day, or today when the field is
empty. Arrow keys move within the grid, Enter or Space picks the focused
day, and Escape closes the picker first and returns to the chip. In the
inline editor, choosing a day, This evening or Clear date updates the
draft and closes the picker. To choose Evening for another date, reopen
that date and use its Evening toggle. In row-level reschedule the picker
stays open for a dedicated Save or Cancel. Allow vertical scroll inside a
constrained panel and flip above its trigger near the viewport edge.
Keep the list and any open editor visible beneath it.

“Today” resolves through the existing app date key. “This evening” sets the
date to today and selects the Evening group. A date can carry Evening
without requiring a clock time. Exact time remains available for timed
tasks. Explicitly selecting a time replaces Evening and selecting Evening
replaces the time. Clearing the date clears both. The chip displays Date
· Evening together when applicable. Use a dedicated day-part value in the
contract if this UX ships. The current schema only accepts a date and an
optional `HH:mm` time. See the implementation decision at the end.
[Date helpers](packages/shared/src/domain/dates.ts) ·
[Task contract](packages/shared/src/domain/types.ts)

## 4. Screen composition

### Layout and interactions

- At 1440 px, use a 232 px navigation rail including the 1 px divider.
  Center a 688 px column within the remaining 1208 px workspace
  (x492–1180). Use `width: min(688px, calc(100% - 64px))` through tablet and
  desktop. Start the header at y48. Align the right edge of Add task with
  the right edge of the column. The title and small date line form one
  heading group. Start the first task group 24 px below it.
- At ≤760 px, use a full-width main surface, 16 px side gutters and a
  top utility row 56 px high plus safe area. Lists and Add task stay in this
  top row. Lists opens a left navigation sheet with the same destinations
  as desktop. Show Today, Upcoming, Someday, Projects and account/theme
  access. Use a 48 px navigation row on phone and 36 px desktop. The
  heading starts 16 px below the utility bar and uses the same column
  alignment. Add no bottom floating add button to this workspace.
- Today shows the task date in a muted one-line heading detail. Include
  dated tasks from active projects and unassigned tasks for `dayKey()`.
  Daytime tasks begin directly under the heading, followed by an Evening
  heading only when it has content. Hide completed uses the existing
  preference. If visible, completion stays in its source group and
  retains order. The empty state uses one line, “Nothing scheduled for
  today,” with the existing Add task action available.
- In the column, reserve the leading 32 px desktop / 44 px phone checkbox
  lane and an 8 px gap to the title. Keep sections and metadata aligned to
  the row content. An open editor replaces the row at the same list index
  and expands in flow. Use the full row width for the panel and account
  for its 1 px border in the grid tracks. The checkbox center and title
  start of the open row match their resting positions horizontally.
  Earlier rows and the header keep their coordinates and later rows move
  down. The editor grows with content and the page owns its scroll.
- Add task opens that same form at the top of the current list or active
  date group with the current date/project prefilled where applicable.
  Existing edits focus the title on desktop and a programmatically
  focusable, labelled editor region on phone. This keeps the soft
  keyboard out of the way until the user targets a text field. Explicit
  Add focuses the editable title on both.
  Keep only one open form. Cancel and Escape return to the originating row
  or Add task button without committing. Preserve dirty drafts on accidental
  outside clicks. When opening another task or changing pages with a dirty
  draft, ask whether to keep editing or discard. Save returns to the
  matching row, or the list heading when the task moved out of the view.
- Subtask rows retain spacing and tree controls when their parent expands.
  The editor can add, rename, reorder and check steps within the draft.
  The checkbox in the open form also updates the draft. In the resting
  row, the checkbox commits completion immediately with Undo. Existing
  moves between projects or dates, nest, promote and reorder remain
  reachable. Support keyboard and pointer workflows and keep a non-drag
  path to move tasks.

### Desktop, 1440 × 900

```text
Resting Today
┌─ Navigation 232 ─┬──────────────── Main workspace ────────────────────┐
│ MyActivity       │          ┌── Task column 688 ──────────────────┐   │
│ Today            │          │ Today [heading]    [⋯] [+ Add task] │   │
│ Upcoming         │          │ Wednesday, Dec 2       [action area]│   │
│ Someday          │          │ □  Review expenses                   │   │
│ Projects         │          │ □  Pack for Saturday        Travel   │   │
│   ● Travel       │          │     ▸ 2 subtasks                      │   │
│                  │          │ Evening                              │   │
│ Theme · Account  │          │ □  Book a hotel room                  │   │
│                  │          └─────────────────────────────────────┘   │
└──────────────────┴─────────────────────────────────────────────────────┘

Open task, with optional date picker
┌─ Navigation ─────┬──────────────── Main workspace ────────────────────┐
│ Today            │          │ Today [heading]    [⋯] [+ Add task] │   │
│ Upcoming         │          │ Wednesday, Dec 2       [action area]│   │
│ Someday          │          │ □  Review expenses                  │   │
│ Projects         │          ╭── Inline editor ───────────────────╮   │
│   ● Travel       │          │ □  Pack for Saturday            [⋯] │   │
│                  │          │    Notes                           │   │
│                  │          │    [Date · Evening] [Travel]       │   │
│                  │          │    ▸ Subtasks ╭─ Date picker ───╮  │   │
│                  │          │    [Cancel]   │ Today / Evening │  │   │
│                  │          │    [Save]     │ Month + days    │  │   │
│                  │          ╰───────────────│ Time / Clear    │──╯   │
│                  │          │ Evening       ╰─────────────────╯  │   │
│                  │          │ □  Book a hotel room [task column] │   │
└──────────────────┴─────────────────────────────────────────────────────┘
```

### Phone, 390 × 844

```text
Resting Today                    Open task, with optional date picker
┌────────────────────────────┐   ┌──────────────────────────────┐
│ [‹ Lists]      [+ Add task]│   │ [‹ Lists]        [+ Add task]│
│  navigation     action area│   │  navigation       action area│
│                            │   │                              │
│ Today [heading]         [⋯]│   │ Today [heading]           [⋯]│
│ Wednesday, Dec 2           │   │ Wednesday, Dec 2             │
│ □  Review expenses         │   │ □  Review expenses           │
│ □  Pack for Saturday       │   │╭─ Inline editor ────────────╮│
│    Travel · 2 subtasks     │   ││□ Pack for Saturday      [⋯]││
│                            │   ││  Notes                     ││
│ Evening                    │   ││  [Date · Evening] [Travel] ││
│ □  Book a hotel room       │   ││╭─ Date picker (overlaid) ─╮ ││
│                            │   │││ Today / This evening    │ ││
│ [task column]              │   │││ Month + days            │ ││
│                            │   │││ Time / Clear            │ ││
│                            │   ││╰─────────────────────────╯ ││
│                            │   ││  Subtasks    [Cancel][Save]││
│                            │   │╰────────────────────────────╯│
│                            │   │ Evening                      │
│                            │   │ □  Book a hotel room         │
│                            │   │ [task column]                │
└────────────────────────────┘   └──────────────────────────────┘
```

### Upcoming and projects

Upcoming defaults to a chronological stack of populated future dates.
Day headers carry the weekday and date, use a 1 px rule, and have 24 px
between groups. Subdivide a date into Evening only when needed. Keep
the existing week navigation, selected date and list/board tools reachable
from Upcoming via a Week view action backed by `/week`. Keep moving tasks
to a specific date, past-date access, drag ordering and the existing
layout preference there. Today always opens in its single-day list.
Someday retains the existing unassigned-task view semantics.

Projects use the same column, title and action anatomy. Put a 10 px color
dot before the project title and project controls under More. A project row
may show a date, Evening, notes and subtask metadata. Hide a repeated
project label within that project. Preserve project list/index, edit, archive,
restore, delete and list/board access. Project deletion retains the existing
confirmation and destination behavior. Organize project tasks by the
existing task tree and order, with room for the same inline editor.
[Upcoming](apps/web/src/components/Upcoming.tsx) ·
[Projects page](apps/web/src/features/projects/ProjectsPage.tsx) ·
[Project task list](apps/web/src/components/ProjectTaskList.tsx)

## 5. Visual acceptance

Produce 12 matched PNGs of the implementation using a fixed app date and a
single fixture, in light and dark at 1440 × 900 and 390 × 844. Use browser
zoom 100%, show CSS viewport and theme in the capture log, and wait for
Inter and transitions. Fixture has at least six rows, including one long
title, a colored project, an expanded parent with two children, a completed
task and an Evening task. Keep scroll position and chosen task constant
across the matched states, placing the edited task second or third with
visible rows both before and after it.

| Capture at each size and theme | Pass conditions                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Resting Today                  | One Today title and a muted date line. No week number, date tabs, weekday dashboard, metrics strip, or multi-day board in this header. Desktop rail 232 px, task column 688 px centered in main, header y48 ±4. Phone has 16 px gutters, 56 px utility row plus safe area, and no second add control. Flat rows, 40/48 px minimum, checkmarks and text share a lane, and project and Evening remain recognizable in both themes.                                                                         |
| Inline edit                    | The same task occupies the same list slot. Header and earlier row positions change by ≤1 px. Subsequent rows move down by the editor's added height. No scrim, blur, centered task dialog, detached drawer or focus trap. Editor stays inside the task column. Show title, Notes, schedule, project, subtasks and explicit Save changes/Cancel. Earlier and later rows remain legible, with no horizontal scroll at 390 px.                                                                              |
| Date picker open inside edit   | The open editor and list stay intact with no change in their positions. The floating panel is visually associated with the Date chip and stays at least 16 px from the phone viewport edge. Show Today, This evening, a month heading, date grid, selected day and a visible focus indicator. Calendar can flip or scroll within its own bounds. No viewport-wide dimming or blur in either theme. Desktop date cells are at least 36 px tall, phone 44 px tall with targets at least 44 px wide at 390. |

Also provide a keyboard and pointer interaction check for each viewport.
Add task opens a title-focused draft, the blank title disables Save, and
Cancel removes the draft. Open a row with the keyboard, use the date grid
with arrow keys, make a date or Evening choice, and verify no persisted
change before Save. Escape returns focus from picker to chip, then from a
clean editor to its row. Verify checkbox activation stays independent, dark
focus stays visible, and title/date/project/child ordering survive reload.
Force a failed save to verify draft retention and retry, then exercise
completion Undo and keyboard reorder. Check a near-bottom date picker
with the onscreen keyboard on a real phone. Supply one extra phone
navigation capture and one populated Upcoming and project capture to show
the shared row rhythm outside Today.

### Open decisions and evidence needed

- Evening storage is a contract decision. Confirm whether it is a separate
  day part for any scheduled date or a Today-only feature. The proposed UI
  assumes any scheduled date can carry Evening. Review representative
  scheduled tasks with real times and verify round trips through the
  shared schema, mobile clients, cache, outbox and server before selecting
  a migration path. Existing exact times must retain their meaning.
- Done Bear dark was unavailable in the observed public demo chrome.
  Things provides static tonal evidence in both appearances. A live dark
  reference would help verify how elevated and focused surfaces feel.
  Precise Things component metrics, held press, multi-select and disabled
  reference states remain unmeasured. MyActivity's state specs are build
  targets informed by the observed hierarchy and measured light controls.
- Phone captures used viewport emulation. Verify software-keyboard
  occlusion, safe-area insets and reachable focus/scroll on iOS Safari and
  Android Chrome during implementation. Use those results to tune picker
  collision without changing its relationship to the inline form.
