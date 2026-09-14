# Weeknote

A private weekly planner inspired by Tweek, with a single outline for each week. Built with React, Tailwind CSS, Motion, Hono, Cloudflare Workers, and D1. Vinext provides the React route/build integration; all API endpoints are handled by Hono.

## Everyday use

- Click **Add a task** and type directly into the outline.
- **Enter** adds a sibling task. **Tab** nests under the previous sibling. **Shift+Tab** moves out one level.
- Drag a task by its handle to reorder it with its descendants. Dragging over a task at another level makes it a sibling of that task. Keyboard dragging is also supported on the focused handle.
- Click the empty checkbox to complete. The checkbox becomes the actual local completion date, such as **22 Tue**. Click the date to reopen.
- Open the panel icon for a task's notes, highlight, subtasks, week, and delete action.
- Moving a task to another week atomically moves its descendants. Completion of a parent and children is independent.
- Titles and notes autosave after a short typing pause or when focus leaves the editor. Failed saves stay in memory with a Retry action and a warning before leaving; this is not an offline-first app.

## Development

```sh
npm ci
npm run db:local
npm run dev
```

The local database is project-local under `.wrangler/`. Schema changes belong in `db/schema.ts`; generate a migration with `npm run db:generate`. The hosted deployment applies migrations before publishing.

```sh
npm run check
npm run test:api  # requires the dev server
npm run build
```

The API integration test uses temporary task IDs in January 2035 and removes its own records. It checks date labels, nested persistence, input validation, cross-origin request rejection, idempotent creation, cycle rejection, revision conflicts, completing/reopening, atomic subtree moves, and cascading deletion.

## Hosting and privacy

The deployment is a private Sites-managed Cloudflare Worker with D1. `.openai/hosting.json` contains the logical D1 binding and site ID, not credentials. Owner-only access is enforced by the hosting gateway. Keep that access policy private: this single-person app intentionally has one workspace, not independent accounts. There are no attachments, AI features, day views, reminders, or third-party calendar connections.

Hono uses prepared SQL statements. Updates use optimistic revisions to detect edits from another device. A detected conflict preserves the local edit and asks for an explicit Retry before saving it over the latest task revision.

## Validation notes

The live Tweek demo and its task editor were inspected with an automated browser. Local API integration, TypeScript, lint, and the production build are checked separately. No broad browser UI QA was requested. The optional `list_week_tasks` WebMCP tool is feature-detected; a supported WebMCP verification context was unavailable, so that experimental hook is unverified and does not affect normal app use.
