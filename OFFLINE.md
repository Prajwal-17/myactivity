# ToDo on your phone and in Chrome

ToDo is an installable PWA. The personal Chrome extension displays the same planner in a **toolbar panel over the current website**. Clicking the icon opens the panel; clicking outside closes it. It does not open a separate browser window or replace the current tab. The panel embeds your ToDo address with narrowly scoped host permissions so it can share the website's sign-in session and offline database.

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

1. Pull this repository onto your computer. The `extension` directory is ready to load; no build or ZIP is required.
2. Open `chrome://extensions`, enable **Developer mode**, choose **Load unpacked**, and select the repository's `extension` directory containing `manifest.json`.
3. Pin ToDo using Chrome's Extensions menu.
4. Right-click ToDo → **Options** and choose `https://todo.prajwal.sh` (the default) or `https://todo.prajwalreddy-dev.workers.dev`. Use the same address as your normal ToDo browser tab.
5. Sign in to that ToDo address in a normal browser tab once and let your planner download. Click ToDo's toolbar icon to open the 420 × 580 panel. If sign-in is needed, the Google button opens the website for authentication; reopen the panel afterward.

The extension uses `storage` and host permissions only for those two ToDo domains. It does not inspect other websites or browsing history, and needs no new Google OAuth callbacks. Chrome may ask you to re-enable the extension after this permissions update. To use another domain later, update `extension/origin.js` and the manifest's host permissions and `frame-src` list together. Keep the extension folder in a permanent location. After an extension update, click **Reload** on its card in `chrome://extensions`.

## Install on mobile

- **Android / Chrome or Brave:** open `https://todo.prajwal.sh` in a normal tab, sign in, then choose the browser menu → **Add to home screen** → **Install** (wording varies by browser). Use the app option when offered, rather than creating a bookmark shortcut. Open its home-screen icon afterward; ToDo should launch without the browser address bar.
- **iPhone / Safari:** open the same address, use **Share → Add to Home Screen**, and open ToDo from that icon. Sign in there if iOS asks again.

Open the installed app online once to download the app shell, all task weeks, notes, subtasks, and existing images. The browser downloads images after the task snapshot; large libraries need more time on the first visit. Keep the app open until that first download completes before testing airplane mode.

## How offline editing works

- Tasks, notes, nested tasks, completion dates, moves, deletions, and compressed image uploads are written to IndexedDB on the device before the app acknowledges the save. Enter and blur keep their existing behavior.
- The durable outbox survives closing and reopening ToDo. You can navigate between downloaded weeks offline.
- Reconnection, opening/focusing ToDo, and periodic checks while it is open retry syncing automatically. Chrome's Background Sync can also retry while the page is closed when the browser permits it. **On iOS, reopen ToDo while online to finish syncing**; closed-app background execution is not guaranteed.
- A change that conflicts with another device stays local and queued. ToDo asks you to review the server version before explicitly applying your change. It never silently overwrites a conflicting server revision. An export option preserves queued text edits for manual recovery.
- Images are stored locally as blobs, including newly captured/uploaded images waiting for R2. The full-size viewer works offline for downloaded images.
- Sign-out is blocked while changes are waiting to sync. Successful sign-out clears the local task/image database. It also closes the planner in other tabs on that origin.
- Google login and the initial download need a connection. If the session expires offline, you can keep using downloaded data; sign in again when online to resume syncing.

Browser storage belongs to one **origin, browser profile, and device**. A custom domain and a `workers.dev` address have separate cookies and offline databases, even though they reach the same Cloudflare database. Use one preferred address for your installed app and extension. Clearing site data, uninstalling with data removal, private browsing, or browser storage eviction can remove unsynced edits. ToDo requests persistent storage, but the browser decides whether to grant it.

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

To test manually: sign in online, wait for the initial download, turn on airplane mode, reload ToDo, add a task with a subtask and image, close and reopen it, then reconnect. Confirm the changes appear from a second device. Also check that expired sessions prompt for sign-in without discarding the outbox.

With that preview running, install Chromium with `pnpm exec playwright install chromium` and run `pnpm test:offline:browser`. This tests desktop and mobile viewports, reloads without a network, nested tasks, image persistence, concurrent tabs, database/R2 sync, and expired sessions. Screenshots are written to `outputs/offline-tests`. An existing Chromium binary can be selected with `PLAYWRIGHT_CHROMIUM_EXECUTABLE`.

Platform references: [Chrome toolbar panels](https://developer.chrome.com/docs/extensions/develop/ui/add-popup), [extension storage and cookies](https://developer.chrome.com/docs/extensions/develop/concepts/storage-and-cookies), [service-worker lifecycle and offline caching](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers), [Web Locks across tabs and workers](https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API), and [Better Auth session renewal](https://better-auth.com/docs/concepts/session-management).

## Selection and undo

- **Ctrl/Cmd-click** tasks to select several, or **Shift-click** for a range. **Ctrl/Cmd+A** selects the current list (or the open task's subtasks). Drag any selected task to move the group; a selected parent's children move with it once.
- **Ctrl/Cmd+Z** undoes the last task action, including an entire pasted Markdown outline, a group move, or deletion. Text fields retain native text undo. The empty task composer can undo a paste that just created tasks.
- Press **Delete** once for a confirmation hint, then again within 2.5 seconds to delete the selection. Holding the key does not confirm. **Escape** clears selection.
- On mobile, open the account menu → **Select tasks**, tap tasks, and use the compact selection bar. Inside a task, use its more menu → **Select subtasks**. Tap Delete twice to confirm; Undo is also available after deletion.

Undo retains the most recent 40 actions across open tabs, and only undoes actions from the current tab session. It works before and after syncing. If another device changed the same fields, ToDo refuses to overwrite those newer changes.

## Recovering from the URL configuration failure

`BETTER_AUTH_URL` now accepts a single URL, comma/newline-separated text, a Cloudflare JSON array, or a JSON-serialized array. The same normalization is used during server rendering and authentication. An array previously caused `.split()` errors in auth and an invalid auth base URL during rendering. This made `/api/auth/get-session`, task updates, and the homepage return 500; the service worker then refused to cache the failed homepage.

After pulling and deploying the fix yourself, reopen **the same origin in the same browser/profile where you made the edits**. Pending edits in IndexedDB will retry automatically; use **Retry** if an older error remains. Do not clear site data or uninstall with data removal before those edits sync. Existing queued tasks are preserved; this fix does not require a new database migration.

For mobile installation, close the old ToDo tabs after sync, reopen the site online, and use Install again. Chrome's installation criteria and service-worker activation are covered by the browser test, but Android's actual installer still runs on your phone. If it stays on “Installing” after the server fix, record the Chrome/Brave version and whether launching the resulting icon shows an address bar.
