# Deploy Weeknote to your Cloudflare account

This is one full-stack **Cloudflare Worker** with a **D1 database**, not a static Pages site. React/Vinext builds the UI; Hono serves the API; Better Auth stores accounts and sessions in D1. Start with a fresh database: no old tasks or account are imported.

## 1. Install and log in

Use Node 22.13+ and pnpm 12.4.1.

```sh
git clone git@github.com:Prajwal-17/todo.git
cd todo
git checkout master
corepack enable
corepack prepare pnpm@12.4.1 --activate
pnpm install --frozen-lockfile
pnpm exec wrangler login
pnpm exec wrangler whoami
```

If you already have the checkout, pull `master` instead of cloning. In Cloudflare, find your Workers subdomain under **Workers & Pages**; the initial address will be `https://weeknote.YOUR-SUBDOMAIN.workers.dev`.

## 2. Create a new D1 database

```sh
pnpm exec wrangler d1 create weeknote
```

In `wrangler.jsonc`, replace the placeholder `database_id` with the ID returned by the command. Keep `binding` as `DB`. Set `BETTER_AUTH_URL` to your actual HTTPS origin (no trailing slash or path), and verify `OWNER_EMAIL`. The default owner is `prajwalreddy.dev@gmail.com`.

```sh
pnpm db:remote
```

This applies the checked-in `drizzle/*.sql` migrations to your remote database. No database export from the old host is needed.

## 3. Set two secrets

Generate two different values using `openssl rand -hex 32` twice. Store the values in your password manager. Do not put them in Git or public frontend variables.

```sh
pnpm exec wrangler secret put BETTER_AUTH_SECRET --config wrangler.jsonc
pnpm exec wrangler secret put OWNER_SETUP_TOKEN --config wrangler.jsonc
```

Paste one generated value at each prompt. If Wrangler offers to create the Worker because it does not exist yet, accept. `BETTER_AUTH_SECRET` is permanent. `OWNER_SETUP_TOKEN` authorizes only your first account creation.

## 4. Build and deploy

```sh
pnpm check
pnpm test
pnpm run deploy
```

`pnpm run deploy` builds and deploys the generated Worker configuration, which includes the UI assets and D1 binding. Open the returned URL. If the actual URL differs from `BETTER_AUTH_URL`, correct that value in `wrangler.jsonc` and run `pnpm run deploy` again.

Choose **Create account**, enter your configured owner email, choose a password, and paste `OWNER_SETUP_TOKEN` into **Setup key**. Once signed in, remove the temporary secret:

```sh
pnpm exec wrangler secret delete OWNER_SETUP_TOKEN --config wrangler.jsonc
```

Only your owner account can access tasks. Additional account creation is blocked once an account exists. Sign in normally afterwards; a setup key is not needed. Test adding a task, reloading, and signing out/in to confirm persistence.

## 5. Optional custom domain

In Cloudflare, open the Worker → **Settings → Domains & Routes → Add → Custom Domain** and select your domain. Once active, change `BETTER_AUTH_URL` in `wrangler.jsonc` to `https://your-domain` and run `pnpm run deploy` again. Sign in again on the new domain; browser cookies do not transfer between domains.

## Later updates

```sh
git pull origin master
pnpm install --frozen-lockfile
pnpm check
pnpm test
pnpm db:remote
pnpm run deploy
```

Keep your actual database ID and origin configured when pulling changes. Never replace an existing D1 database for a routine code update. Keep `.dev.vars` for localhost values only; it is ignored by Git and does not deploy your secrets.

## Old OpenAI hosting: deletion still pending

The code no longer uses the Sites build plugin, hosting manifest, or ChatGPT identity headers. The old site has been restricted to its owner, removing public access. The available Sites tools do **not** support deleting the site or its database, so those hosted resources have **not** been deleted. Complete their deletion through the hosting management UI if available, or ask OpenAI support to remove the Weeknote site and its associated database. Removing a local manifest or restricting access is not resource deletion.

## Troubleshooting

- **No such table:** run `pnpm db:remote` against the database ID in `wrangler.jsonc`.
- **Authentication environment is missing:** verify both runtime vars and the `BETTER_AUTH_SECRET` secret.
- **Enter your owner setup key:** verify the setup secret is at least 32 characters and matches the field exactly.
- **Account already exists:** sign in. Signup is intentionally closed after provisioning.
- **Origin/auth errors:** ensure `BETTER_AUTH_URL` exactly matches the origin you are visiting.

References: [Cloudflare Vite deployment](https://developers.cloudflare.com/workers/vite-plugin/get-started/), [D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/), [Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/), [Custom domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/).
