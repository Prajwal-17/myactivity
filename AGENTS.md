# Working on MyActivity

Read the app's `AGENTS.md` before editing it. For web UI work, read
[DESIGN.md](DESIGN.md).

- `apps/web` owns React routes, UI, browser persistence, and the PWA.
- `apps/backend` owns the Cloudflare Worker, authentication, workspace Durable
  Object, D1 schema, and private R2 files.
- `packages/shared/src/domain` owns task hierarchy, order, dates, and validation.
  `packages/shared/src/api` owns transport, the workspace protocol, and the local
  outbox. Share code through `@myactivity/shared` subpaths and keep platform APIs
  in the apps. Keep `packages/typescript-config` independent.

Preserve account isolation, hierarchy and ordering, durable queued writes, and
optimistic rollback and retry. Keep credentials out of workspace caches and
commits. Keep production bindings and data out of routine development and tests.

Keep routes and providers small. Use PascalCase for components and kebab-case
for utilities and hooks. Reuse existing logic and keep tests focused on behavior
and recovery. Preserve third-party license notices. Keep README files focused
on setup and everyday commands. Leave screenshots, test outputs, generated
native projects, and historical implementation reports out of version control.

Use Node 24 and pnpm 12.4.1. See [README.md](README.md) for setup. Before
committing, check formatting, lint, types, and relevant tests. Run the affected
builds after dependency or platform changes.
