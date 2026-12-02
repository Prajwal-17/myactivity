# MyActivity

MyActivity is a personal planner for tasks, projects, weekly notes, and writing. The React web app and Expo mobile app share a Cloudflare Worker backend.

Use Node 24 and pnpm 12.4.1.

```sh
pnpm install --frozen-lockfile
pnpm dev:local
```

Open `http://localhost:5173` and enter a development email. The Hono Worker listens on `http://localhost:8787`, and its isolated D1 and R2 state is stored in `apps/backend/.wrangler/local-dev/`.

- [React web app](apps/web/README.md)
- [Cloudflare Worker setup](apps/backend/README.md)
- [Expo mobile app](apps/mobile/README.md)

```sh
pnpm check
pnpm lint
pnpm --filter @myactivity/web exec playwright install chromium
pnpm test
pnpm build
```
