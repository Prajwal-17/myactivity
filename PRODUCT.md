# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

The sole primary user is the product owner. They use ToDo for daily personal task planning across desktop and mobile-sized screens, including installed PWA and offline use.

There are no collaboration, team, administrator, or public-audience workflows.

## Product Purpose

ToDo is a private place to capture, organize, schedule, and complete the owner's personal tasks. It should make everyday planning dependable without expanding into a broad productivity suite.

Success means the owner can quickly understand today's work, plan upcoming work, manage lists and subtasks, and trust changes to survive offline use, synchronization, recurrence, and recovery scenarios.

## Positioning

ToDo is a personalized implementation of the parts of TickTick that matter to its owner. Its advantage is not feature breadth: it keeps the focused task, list, calendar, recurrence, and offline experience while excluding collaboration, subscriptions, AI features, habits, analytics, and other unrelated productivity modules.

## Operating Context

- **Today-first planning:** Today is the initial view, with overdue unfinished work separated from today's tasks.
- **Organization:** Tasks live in lists and optional sections and can be viewed through All, Today, Next 7 Days, Inbox, Calendar, Completed, and Trash.
- **Scheduling:** Dates and times are set explicitly. Week and 3-day calendars support date and time placement; a month grid exists only in the date picker.
- **Task depth:** Rich descriptions, images, and one level of true subtasks live inside task details. Description checkboxes are document content rather than task records.
- **Personal devices:** The product is used across responsive desktop and mobile web layouts. IndexedDB, an operation outbox, and an offline shell support unreliable or absent connectivity; synchronization reconciles changes across tabs and devices.
- **Access:** Google authentication admits only the verified identity matching the configured owner email.

## Capabilities and Constraints

- The application is an owner-only responsive web/PWA, not a native mobile application.
- The only application modes are List, Week, and 3-day.
- Tasks support quick creation, details, images, one-level subtasks, explicit scheduling, recurrence, bulk actions, drag and drop, completion, Won't Do, Trash, restoration, and Undo.
- Task scheduling stores an optional local-calendar date and optional time with an IANA timezone. A time always requires a date. There are no deadlines, durations, or reminders.
- Recurrence supports scheduled and completion-based rules, stable occurrences, scoped edits, exceptions, and preserved completed history.
- Local changes are durable before appearing saved. Conflicts preserve local work and require an explicit Keep local or Use server decision.
- Private images are authenticated and stored in R2; D1 holds versioned entity data. Revision checks and idempotent mutation IDs protect atomic writes.
- Existing data from the previous planner is intentionally not migrated. The version 2 database, API, browser storage, and service-worker caches remain isolated from the legacy application.
- Search, tags, custom filters, habits, focus timers, statistics, standalone notes, collaboration, sharing, integrations, subscriptions, AI features, and natural-language date parsing are explicitly out of scope.
- Additional personal constraints are currently undecided; future work should ask rather than infer them.

## Brand Commitments

- Preserve the product name **ToDo**.
- The product is personal, quiet, focused, and intentionally inspired by TickTick's core task-management experience.
- TickTick is a reference and inspiration, not a claim of affiliation or a requirement to reproduce its entire product.

## Evidence on Hand

- [`README.md`](README.md) records the implemented product behavior, stack, local workflow, persistence model, and rollout constraints.
- [`docs/REBUILD-SPEC.md`](docs/REBUILD-SPEC.md) is the detailed product and interaction specification, including explicit exclusions and defaults.
- [`docs/ACCEPTANCE.md`](docs/ACCEPTANCE.md) and [`docs/qa/`](docs/qa/) contain verification records and responsive-state screenshots across desktop, tablet, and mobile widths.
- [`docs/reference/NOTES.md`](docs/reference/NOTES.md) contains observations from the TickTick reference product.
- The repository contains working domain, API, synchronization, authentication, offline, and UI implementations plus core, API, offline, load, and browser tests.
- There are no public testimonials, customer claims, benchmarks, press mentions, pricing claims, or third-party endorsements on hand. Future work must not fabricate them.

## Product Principles

1. **Optimize for one real owner.** Prefer the owner's recurring daily workflow over generic multi-user flexibility.
2. **Keep task management focused.** Deeply support the chosen task, list, calendar, subtask, and recurrence workflows without accumulating adjacent productivity features.
3. **Make explicit actions trustworthy.** Scheduling, moving, recurrence changes, conflicts, destructive actions, and Undo should be clear and reversible where possible.
4. **Remain dependable offline.** Preserve local work first, communicate synchronization state, and never silently discard conflicts or queued changes.
5. **Carry one coherent experience across screen sizes.** Adapt navigation, detail presentation, calendar behavior, drag interactions, and touch targets to the device while preserving the same product model.

## Accessibility & Inclusion

The interface must support keyboard operation, visible focus, reduced motion, screen-reader-compatible controls, safe-area insets, and touch-friendly targets. Drag-and-drop workflows require equivalent Move and Schedule actions, and browser Back must close the active task or overlay predictably.
