# Arc on your phone and in Chrome

Arc is now an installable PWA. The personal Chrome extension opens that same planner from its toolbar icon. Both use the browser's local database and Google session on your chosen Arc address. There is no second frontend bundle, iframe, remote extension code, or Chrome Web Store dependency.

## Deploy this update

Use Node 22.13+ and pnpm. From the project directory:

```sh
pnpm install --frozen-lockfile
pnpm db:remote
pnpm run deploy
```

Apply the migration **before** deploying the new Worker. It adds `tasks.last_mutation_id`, which makes an interrupted sync safe to retry; it does not delete tasks or accounts. Existing D1, R2, Google credentials, and the list of allowed `BETTER_AUTH_URL` origins remain in use. No additional Cloudflare product or secret is needed.

The normal build also generates `dist/client/sw.js` and its asset list. Deploy with the project script so the service worker and manifest are included. Service workers require HTTPS (localhost is allowed for development).

## Install the Chrome extension

1. Run `pnpm extension:package`, then copy `outputs/arc-extension.zip` to your computer and extract it. You can also copy the repository's `extension` directory directly.
2. Open `chrome://extensions`, enable **Developer mode**, choose **Load unpacked**, and select the extracted directory containing `manifest.json`.
3. Pin Arc using Chrome's Extensions menu.
4. Right-click Arc → **Options** and enter your deployed HTTPS address. The default is `https://arc.prajwalreddy-dev.workers.dev`.
5. Click Arc's toolbar icon. It opens a regular tab. Sign in with Google once and let your planner download before using it offline.

The extension only requests `storage` permission for the chosen address. It does not replace new tabs, inspect tabs/history, or need new Google OAuth callbacks. Keep the extracted folder in a permanent location. After an extension update, click **Reload** on its card in `chrome://extensions`.

## Install on mobile

- **Android / Chrome:** open your deployed Arc address, sign in, then use the browser menu → **Add to home screen** / **Install app**.
- **iPhone / Safari:** open the same address, use **Share → Add to Home Screen**, and open Arc from that icon. Sign in there if iOS asks again.

Open the installed app online once to download the app shell, all task weeks, notes, subtasks, and existing images. The browser downloads images after the task snapshot; large libraries need more time on the first visit. Keep the app open until that first download completes before testing airplane mode.

## How offline editing works

- Tasks, notes, nested tasks, completion dates, moves, deletions, and compressed image uploads are written to IndexedDB on the device before the app acknowledges the save. Enter and blur keep their existing behavior.
- The durable outbox survives closing and reopening Arc. You can navigate between downloaded weeks offline.
- Reconnection, opening/focusing Arc, and periodic checks while it is open retry syncing automatically. Chrome's Background Sync can also retry while the page is closed when the browser permits it. **On iOS, reopen Arc while online to finish syncing**; closed-app background execution is not guaranteed.
- A change that conflicts with another device stays local and queued. Arc asks you to review the server version before explicitly applying your change. It never silently overwrites a conflicting server revision. An export option preserves queued text edits for manual recovery.
- Images are stored locally as blobs, including newly captured/uploaded images waiting for R2. The full-size viewer works offline for downloaded images.
- Sign-out is blocked while changes are waiting to sync. Successful sign-out clears the local task/image database. It also closes the planner in other tabs on that origin.
- Google login and the initial download need a connection. If the session expires offline, you can keep using downloaded data; sign in again when online to resume syncing.

Browser storage belongs to one **origin, browser profile, and device**. A custom domain and a `workers.dev` address have separate cookies and offline databases, even though they reach the same Cloudflare database. Use one preferred address for your installed app and extension. Clearing site data, uninstalling with data removal, private browsing, or browser storage eviction can remove unsynced edits. Arc requests persistent storage, but the browser decides whether to grant it.

## Sessions

Sessions last **20 days**, with renewal after a day of activity. Google may still require sign-in after explicit sign-out, revoked sessions, browser cookie deletion, or expiration. Keep `BETTER_AUTH_SECRET` stable across deployments. The local cached profile only unlocks downloaded data; every server sync still requires the authenticated owner session.

## Development and verification

```sh
pnpm check
pnpm test
pnpm db:local
pnpm build
pnpm exec wrangler dev --config dist/server/wrangler.json --persist-to "$PWD/.wrangler/state" --port 3000
```

Use the production build for service-worker/offline checks. The development server intentionally does not install a service worker. See the existing local owner fixture instructions in `CLOUDFLARE.md` before running `pnpm test:api`.

To test manually: sign in online, wait for the initial download, turn on airplane mode, reload Arc, add a task with a subtask and image, close and reopen it, then reconnect. Confirm the changes appear from a second device. Also check that expired sessions prompt for sign-in without discarding the outbox.

With that preview running, install Chromium with `pnpm exec playwright install chromium` and run `pnpm test:offline:browser`. This tests desktop and mobile viewports, reloads without a network, nested tasks, image persistence, concurrent tabs, database/R2 sync, and expired sessions. Screenshots are written to `outputs/offline-tests`. An existing Chromium binary can be selected with `PLAYWRIGHT_CHROMIUM_EXECUTABLE`.

Platform references: [Chrome extension tabs API](https://developer.chrome.com/docs/extensions/reference/api/tabs), [service-worker lifecycle and offline caching](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers), [Web Locks across tabs and workers](https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API), and [Better Auth session renewal](https://better-auth.com/docs/concepts/session-management).
