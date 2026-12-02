# Backend

Follow the [root instructions](../../AGENTS.md).

- Keep route wiring in `src/index.ts`, feature handlers in
  `src/features/<feature>`, and D1 resource queries in `src/data/resources.ts`.
  Reuse handlers across workspace WebSocket operations and existing HTTP routes.
  Update shared protocol contracts when changing workspace operations.
- Validate payloads with Zod and scope every resource lookup and mutation to
  the verified account. Route each account to its own hibernating Durable
  Object. Preserve command serialization, session checks, and change
  notifications. D1 is authoritative and R2 attachments are private.
- Keep existing migrations intact. Preserve queued R2 cleanup on Trash purge
  so a failed file deletion can be retried after the D1 change commits.
- Gate email sign-in behind the `dev-local` configuration. Serve the web
  bypass only on loopback or `myactivity-dev-tunnel.prajwal.sh`. Production
  builds must exclude it. Use disposable state and local bindings in tests.
