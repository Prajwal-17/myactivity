# ToDo browser extension · 1.4.0

The toolbar panel embeds the live ToDo app, so it receives the same typography, task dialog, week navigation and account menu as the website. There is no second planner build to maintain.

## Install or update

1. Pull the latest `master` and deploy the app.
2. Open `chrome://extensions` (or `brave://extensions`) and enable Developer mode.
3. For a first install, choose **Load unpacked** and select this `extension` directory. For an existing install, click **Reload** on ToDo.
4. Open ToDo online and sign in again after the database reset, then reopen the toolbar panel.

Settings supports `https://todo.prajwal.sh` and `https://todo.prajwalreddy-dev.workers.dev`. The panel shares the app’s session and offline storage. This release updates all icons and domains to ToDo; the panel automatically opens at today on narrow screens and supports Ctrl/Cmd-click links. Saved extension addresses from the old brand map to the new domains. Existing browser storage identity is preserved. Deletion notifications still offer Undo.

Run `pnpm test:extension:browser` against the locally running production build to verify the native toolbar action, shared session, account menu, offline close/reopen and eventual D1 sync. The test changes only a temporary extension copy to use a local HTTPS proxy.
