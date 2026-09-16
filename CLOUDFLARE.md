# Deploy ToDo to your Cloudflare account

This is one full-stack **Cloudflare Worker** with a **D1 database**, not a static Pages site. React/Vinext builds the UI; native `app/api` route handlers serve the API through Drizzle; Better Auth stores accounts and sessions in D1. Start with a fresh database: no old tasks or account are imported.

## 1. Install and log in

Use Node 22.13+ and pnpm 12.4.1.

```sh
git clone git@github.com:Prajwal-17/arc.git
cd arc
git checkout master
corepack enable
corepack prepare pnpm@12.4.1 --activate
pnpm install --frozen-lockfile
pnpm exec wrangler login
pnpm exec wrangler whoami
```

If you already have the checkout, pull `master` instead of cloning. This rebrand targets a new `todo` Worker, `todo` D1 database, and `todo-images` bucket. The checked-in database ID is a placeholder: replace it after creating D1. The old Worker’s secrets, resources and domains are not copied automatically. These instructions follow the requested fresh start; export any data you decide to retain before resetting it. Update the Google Console redirect URI when changing the Worker URL. In Cloudflare, find your Workers subdomain under **Workers & Pages**; the initial address will be `https://todo.YOUR-SUBDOMAIN.workers.dev`.

## 2. Create a new D1 database

```sh
pnpm exec wrangler d1 create todo
```

In `wrangler.jsonc`, replace the placeholder `database_id` with the ID returned by the command. Keep `binding` as `DB`. Set `BETTER_AUTH_URL` to your actual HTTPS origin, or a comma-separated list of all the origins you use (no paths), and verify `OWNER_EMAIL`. The default owner is `prajwalreddy.dev@gmail.com`.

```sh
pnpm db:remote
```

This applies the single `drizzle/0000_initial.sql` baseline to an empty remote database. Do not apply it over the previous schema; dropping task rows alone is not a reset. Recreate the database (or clear all old tables, including migration history) first. No database export from the old host is needed.

## 3. Create private image storage and set secrets

```sh
pnpm exec wrangler r2 bucket create todo-images
pnpm exec wrangler secret put BETTER_AUTH_SECRET --config wrangler.jsonc
pnpm exec wrangler secret put GOOGLE_CLIENT_ID --config wrangler.jsonc
pnpm exec wrangler secret put GOOGLE_CLIENT_SECRET --config wrangler.jsonc
```

Generate `BETTER_AUTH_SECRET` with `openssl rand -hex 32` and save it securely. The Google credentials come from the console below. Keep the R2 bucket private: do not enable its public development URL. Images are served through authenticated Worker endpoints. R2 must be enabled in your Cloudflare account before creating the bucket.

## 4. Configure Google OAuth, build and deploy

Create a **Web application** OAuth client in [Google Cloud Console](https://console.cloud.google.com/apis/credentials). Configure the consent screen; while in testing, add your owner Google email as a test user.

**Authorized JavaScript origins:**

```text
http://localhost:3000
https://todo.YOUR-SUBDOMAIN.workers.dev
```

**Authorized redirect URIs:**

```text
http://localhost:3000/api/auth/callback/google
https://todo.YOUR-SUBDOMAIN.workers.dev/api/auth/callback/google
```

Replace the production origin with your actual address. Add **every** origin listed in `BETTER_AUTH_URL` to Authorized JavaScript origins and add each origin followed by `/api/auth/callback/google` to Authorized redirect URIs. ToDo sends Google the callback for the address you are currently visiting. There is no trailing slash on the callback URL. Google client credentials are runtime secrets, never `VITE_` variables.

```sh
pnpm check
pnpm test
pnpm run deploy
```

Open the deployed URL and select **Continue with Google**. Only the verified Google account matching `OWNER_EMAIL` can create an account or access the planner. No password or setup key is required. The initial migration creates an empty schema; it does not import or modify a previous deployment. Remove the obsolete `OWNER_SETUP_TOKEN` secret if you set one previously.

The image migration is included in `pnpm db:remote`. Test a photo upload, opening/zooming it, and reloading the task. Images use private R2 storage; D1 stores their metadata. Up to 12 images per task; JPEG, PNG, and WebP inputs up to 20 MB/40 megapixels. Browser compression produces a maximum 2560px long edge at WebP quality 0.92, retaining a smaller original when no resize is needed. Uploaded output must be under 5 MB. This is high-quality lossy compression, not archival lossless storage. Camera capture depends on browser/device support; unsupported HEIC should be exported to JPEG.

## 5. Use multiple domains at the same time

Add your custom domains under Worker → **Settings → Domains & Routes → Add → Custom Domain**. Keep the Workers development URL enabled if you also want to use it.

Set the existing `BETTER_AUTH_URL` runtime variable **once** to a comma-separated list. A single URL still works; spaces/newlines between URLs are also accepted.

```text
https://todo.prajwalreddy-dev.workers.dev,https://YOUR-DOMAIN,https://todo.YOUR-DOMAIN
```

Replace the example domains with your actual addresses. If you deploy through Wrangler, keep the same list in `wrangler.jsonc` → `vars` so a future deployment does not overwrite the dashboard setting. Never deploy the placeholder names above.

For that list, register these **Authorized redirect URIs** in the same Google OAuth client:

```text
https://todo.prajwalreddy-dev.workers.dev/api/auth/callback/google
https://YOUR-DOMAIN/api/auth/callback/google
https://todo.YOUR-DOMAIN/api/auth/callback/google
```

Also register the three bare origins under **Authorized JavaScript origins**. After deploying this version and saving the list, you can switch between those addresses without changing configuration. Only adding a new domain requires another configuration update.

ToDo selects the base URL from the actual incoming request after checking it against the list. It never uses arbitrary `Host` or `X-Forwarded-Host` values to choose an OAuth callback. Unknown origins are rejected. Use full HTTPS origins without paths or wildcards; HTTP loopback addresses are supported for local development only.

All domains connect to the same Worker, D1 database and R2 bucket, so they show the same account and tasks. Browser cookies remain scoped to each host: sign in once on each domain. OAuth must start and finish on the same domain. Signing out on one host does not sign out independent sessions on the others.

## Later updates

```sh
git pull origin master
pnpm install --frozen-lockfile
pnpm check
pnpm test
pnpm db:remote
pnpm run deploy
```

Keep your actual database ID and origin list configured when pulling changes. Never replace an existing D1 database for a routine code update. Keep `.dev.vars` for localhost values only; it is ignored by Git and does not deploy your secrets.

## Old OpenAI hosting: deletion still pending

The code no longer uses the Sites build plugin, hosting manifest, or ChatGPT identity headers. The old site has been restricted to its owner, removing public access. The available Sites tools do **not** support deleting the site or its database, so those hosted resources have **not** been deleted. Complete their deletion through the hosting management UI if available, or ask OpenAI support to remove the ToDo site and its associated database. Removing a local manifest or restricting access is not resource deletion.

## Troubleshooting

- **No such table:** run `pnpm db:remote` against the database ID in `wrangler.jsonc`.
- **Authentication environment is missing:** verify both runtime vars and the `BETTER_AUTH_SECRET` secret.
- **Google sign-in fails:** check the client ID/secret, exact redirect URI, consent-screen test users, and verified owner email. Live OAuth requires real Google credentials.
- **Origin/auth errors:** ensure the origin you are visiting is included in `BETTER_AUTH_URL`; register its matching Google callback URL too.

References: [Cloudflare Vite deployment](https://developers.cloudflare.com/workers/vite-plugin/get-started/), [D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/), [Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/), [Custom domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/).

## Offline app and personal Chrome extension

See [OFFLINE.md](./OFFLINE.md) for this update’s D1 migration, mobile installation, unpacked Chrome extension, offline sync behavior, and 20-day session settings.

### Multiple app addresses

`BETTER_AUTH_URL` accepts a single origin, comma/newline-separated origins, or a JSON array (including arrays configured in `wrangler.jsonc`). Server rendering and API authentication use the same parser. Register `/api/auth/callback/google` for each HTTPS origin in Google Console. Never include paths or wildcard hosts in this setting.
