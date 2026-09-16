# Arc browser extension · 1.3.0

The toolbar panel embeds the live Arc app, so it receives the same typography, task dialog, week navigation and account menu as the website. There is no second planner build to maintain.

## Install or update

1. Pull the latest `master` and deploy the app.
2. Open `chrome://extensions` (or `brave://extensions`) and enable Developer mode.
3. For a first install, choose **Load unpacked** and select this `extension` directory. For an existing install, click **Reload** on Arc.
4. Open Arc online and sign in again after the database reset, then reopen the toolbar panel.

Settings supports `https://arc.prajwal.sh` and the existing Workers URL. The panel shares the app’s session and offline storage. This release uses the fresh database cache namespace and omits Undo last action / Select tasks from the account menu. Deletion notifications still offer Undo.

Run `pnpm test:extension:browser` against the locally running production build to verify the native toolbar action, shared session, account menu, offline close/reopen and eventual D1 sync. The test changes only a temporary extension copy to use a local HTTPS proxy.
