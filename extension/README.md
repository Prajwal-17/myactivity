# ToDo Chrome extension

This is a Manifest V3 extension for a personal, developer-mode Chrome install. It adds a native toolbar popup for quick task capture, Today/focus triage, Upcoming tasks, and one-click completion. The popup talks to the existing ToDo API with the session belonging to the configured app origin; it does not duplicate the main planner or read other tabs.

The manifest pins a stable developer-mode extension ID. The app’s request guard trusts that exact ID for task/project writes, while still rejecting other cross-origin write requests.

## Install locally

1. Deploy ToDo or run it at `http://localhost:3000`.
2. Open the app once and complete Google sign-in.
3. Open `chrome://extensions`, enable **Developer mode**, and choose **Load unpacked**.
4. Select this `extension` directory.
5. Open the extension’s **Details → Extension options** if you need to choose a different configured origin.

The production origin is selected by default. The worker deployment and the two local development origins are available in Settings. Only those explicit origins are allowed by the extension and its host permissions.

## Updating

After pulling a new commit, return to `chrome://extensions` and click **Reload** on ToDo. Chrome may keep the popup open from the previous version; close and reopen it after reloading.

The icon is the same asset used by the ToDo web app. No build step is required.
