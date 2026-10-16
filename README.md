# MyActivity

A personal planner for web, iOS, and Android: tasks, projects, weekly planning, subtasks, Markdown notes, and private attachments.

Use Node 24 and pnpm 12.4.1.

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm dev:local
```

Open `http://localhost:3000` and enter a development email. Local workspaces use isolated D1/R2 data in `apps/web/.wrangler/local-dev/`.

- [Web setup and deployment](apps/web/README.md)
- [Mobile setup and Android APK](apps/mobile/README.md)
- [Contributor guidance](AGENTS.md)

The workspace contains `apps/web`, `apps/mobile`, `packages/shared`, and `packages/typescript-config`. Shared code covers domain rules, API transport, local persistence/sync, and design tokens. Both apps open cached workspaces immediately, save task/project/note edits on the device, and sync while active and connected. Files require a connection.

```sh
pnpm dev       # Web app with Google authentication
pnpm build
pnpm check
pnpm lint
pnpm test
pnpm format
```

Run app-specific commands through `pnpm --filter @myactivity/web` or `pnpm --filter @myactivity/mobile`.
