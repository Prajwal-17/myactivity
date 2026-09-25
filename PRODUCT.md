# ToDo

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React, TypeScript, Vinext, Cloudflare Workers and D1, Better Auth with Google OAuth, Tailwind CSS, TanStack Query, Zustand, Radix-based shadcn/ui components, and Motion. The original Bun/Hono/SQLite backend has been replaced by Vinext route handlers and D1.

## Users

A developer managing personal work and life tasks.

## Product Purpose

Capture tasks quickly, organize them by project, reorder tasks and check subtasks inline, and schedule work when needed, and finish it from a list or board.

## Capabilities and Constraints

Google OAuth for a fixed allowlist of verified accounts, with each account's data isolated. Optional task dates and times use India time, with Today and an Upcoming week strip. Private files attach to tasks. No task priorities, reminders, or monthly calendar. Minimal cost and UI.

## Brand Commitments

ToDo uses its own direct task organization and restrained interaction language. User explicitly requires dark-only styling, premium restrained accent colors, an OKLCH palette, and shadcn/ui for all base components. The accent is warm coral; Focus has been removed. Task dragging and visible subtasks support direct list editing, cross-level moves, and page-level scrolling.

## Assumptions selected for this build

Name: ToDo. Someday, Today, and Upcoming are the smart lists. Today includes overdue tasks; Upcoming shows seven date columns starting at the selected date. Archived projects are excluded from these date views. New tasks default to Someday even when captured from a project; Today and Upcoming capture prefill the relevant date. Completed tasks stay in a collapsed, searchable group in the current list, with 20 tasks per page. Projects support archive, restore, deletion that returns tasks to Someday, and random selection from the available project colors. Tasks support notes, sortable subtasks, searchable project moves, duplication, optional scheduling, private file attachments, and To do / Done status in project boards. A project list/kanban toggle, search, inline completion history, and keyboard shortcuts support the core workflow. D1 stores resource rows and R2 stores attachment bytes. No paid third-party service is required.

## Product Principles

Fast capture. Clear task ownership. Low visual noise. Personal data persists. Keyboard and mobile access.

The workspace dropdown and breadcrumb bar are removed. Desktop navigation uses a non-scrolling collapsible sidebar, with paginated projects and signed-in email at the bottom. Mobile opens to Upcoming and uses bottom navigation, a dedicated Search screen, a project dialog, and a header Account button for email and sign out, with no mobile sidebar. Compact task rows share circular completion controls, left-side disclosure, and right-side project labels.

Component styling uses Tailwind utilities. Global CSS is limited to semantic tokens, shared base/component rules, and keyframes. TanStack Query manages server reads and saves; Zustand manages optimistic workspace interactions. Primary task creation and editing use the same borderless detail workspace, with a two-zone desktop dialog and a full-screen mobile dialog; the expandable task drawer is not part of this workflow.
