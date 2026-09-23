---
name: ToDo
description: A quiet, dark workspace for personal task planning.
colors:
  background: "oklch(0.18 0.008 240)"
  foreground: "oklch(0.92 0.006 240)"
  muted-foreground: "oklch(0.68 0.01 240)"
  primary: "oklch(0.74 0.085 285)"
  surface: "oklch(0.205 0.008 240)"
  surface-raised: "oklch(0.245 0.01 240)"
  border: "oklch(0.29 0.009 240)"
  accent: "oklch(0.27 0.035 285)"
  success: "oklch(0.64 0.035 155)"
  overdue: "oklch(0.65 0.075 25)"
typography:
  title:
    fontFamily: "Nunito Variable, sans-serif"
    fontSize: "24px"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "-0.025em"
  body:
    fontFamily: "Nunito Variable, sans-serif"
    fontSize: "16px"
    fontWeight: 400
  label:
    fontFamily: "Nunito Variable, sans-serif"
    fontSize: "13px"
    fontWeight: 500
rounded:
  sm: "4px"
  md: "6px"
  control: "7px"
  lg: "8px"
  xl: "12px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.background}"
    rounded: "{rounded.control}"
  input:
    backgroundColor: "{colors.surface-raised}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.control}"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.xl}"
---

# Design System: ToDo

## Overview

**Creative North Star: "Quiet daily workspace"**

The current UI is a restrained, dark task workspace. It keeps today's tasks and actions easy to scan, using subtle surface changes, quiet grouping, and a sparing dusty-periwinkle signal. The compact desktop layout carries the same controls into a touch-friendly mobile arrangement.

**Key Characteristics:**
- Dark blue-gray surfaces and pale text.
- Compact task rows, clear dividers, and subdued metadata.
- Dusty periwinkle for primary actions and scheduled dates; red and green for status.

## Colors

The palette is defined in `app/globals.css`; frontmatter records its reusable visual roles. Dusty periwinkle is a small signal against dark neutral surfaces. A deeper plum-periwinkle wash marks selection, while red and green communicate task state.

**The Sparse Signal Rule.** Keep the periwinkle primary color for actions and time-related emphasis so task titles remain the visual priority.

## Typography

Nunito Variable is the loaded interface face. Task titles and controls use modest weight changes. The Today heading is larger and semibold, while dates, counts, hints, and metadata are smaller and quieter. Numeric metadata uses tabular figures where alignment matters.

## Layout

Desktop presents a fixed navigation rail beside a flexible main region. The main view places a compact heading, view controls, quick add, and task groups in a vertical sequence. Rows use consistent horizontal alignment and thin separators. Below 768px, bottom navigation and larger touch targets replace the desktop rail; safe-area insets are respected.

## Elevation & Depth

The everyday task surface is flat. Borders and small tonal shifts separate rows, input surfaces, and active navigation. Shadows are reserved for raised controls and overlays.

## Shapes

Controls use small rounded corners; cards and dialogs are more rounded. Task rows stay rectangular and rely on their divider rather than individual card outlines. Small status badges may be pill-shaped.

## Components

### Buttons

Primary buttons use dusty periwinkle with dark text. Ghost and secondary buttons stay close to the surrounding surface until hover or focus. All interactive controls show a visible focus ring.

### Inputs / Fields

Fields use a raised dark fill, fine border, pale text, and muted placeholder. Focus strengthens the border and adds a soft ring.

### Navigation

The active destination uses a subtle accent fill and clear text; inactive destinations use quieter text. Mobile navigation preserves the same hierarchy with icon-and-label items.

### Task Rows

Task titles lead, with a left completion control and compact metadata on the right. Hover adds a restrained surface fill. Completion, overdue dates, and selection use their own status colors.

## Do's and Don'ts

### Do:
- **Do** preserve the compact, today-first reading order.
- **Do** use the existing token roles and Nunito Variable for live variations.
- **Do** preserve visible focus, safe-area spacing, and usable touch targets.

### Don't:
- **Don't** turn task rows into separate cards.
- **Don't** use the primary signal as a large background treatment in the task list.
