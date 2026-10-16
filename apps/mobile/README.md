# MyActivity mobile

Expo Router app for iOS and Android, sharing the web backend and `@myactivity/shared` code.

From the repository root:

```sh
cp apps/mobile/.env.example apps/mobile/.env
pnpm dev:local
```

In another terminal, set `EXPO_PUBLIC_API_URL=http://localhost:3000` in `apps/mobile/.env`, then run:

```sh
pnpm --filter @myactivity/mobile dev:go
```

For an Android emulator or USB device, forward the local backend with `adb reverse tcp:3000 tcp:3000`. Email entry is available only in development against the isolated backend. Expo web can use `pnpm --filter @myactivity/mobile exec expo start --web --port 8081`.

Native Google sign-in uses Android Credential Manager and the iOS Google SDK, following [Expo’s Google authentication guide](https://docs.expo.dev/guides/google-authentication/). It requires a native development/release build; Expo Go supports the isolated email workspace only. Point `EXPO_PUBLIC_API_URL` to the HTTPS backend and configure:

- `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`: the same Web OAuth client as backend `GOOGLE_CLIENT_ID`.
- `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`: the iOS OAuth client for the selected bundle ID, required for iOS builds.

Create Android OAuth clients for `com.prajwal.myactivity` and `com.prajwal.myactivity.dev`, with each actual signing certificate’s SHA-1. Create separate iOS clients for those bundle IDs. Keep clients in the same Google Cloud project. Set the public IDs in `.env` and the matching EAS environments; GitHub APK workflows read repository variable `GOOGLE_WEB_CLIENT_ID`. No Firebase project or Google service files are required. Never put the Google client secret in the app.

The native SDK returns a Google ID token; Better Auth verifies it and the owner allowlist, then returns a signed app session stored in SecureStore. The mobile client no longer opens a server OAuth browser or exchanges one-time grants. Expo web retains browser OAuth.

```sh
pnpm --filter @myactivity/mobile android  # Android SDK required
pnpm --filter @myactivity/mobile ios      # macOS and Xcode required
pnpm --filter @myactivity/mobile dev      # Installed development client
pnpm --filter @myactivity/mobile test
pnpm --filter @myactivity/mobile export
```

Run the [Android development workflow](../../.github/workflows/mobile-dev-build.yaml) manually in Actions. Select the branch and set `api_url` (default: `https://myactivity-dev-tunnel.prajwal.sh`). Download `myactivity--dev-<commit>.apk` and install with `adb install -r <apk>`. This standalone **MyActivity Dev** app needs neither Metro nor Expo Go and uses the separate package `com.prajwal.myactivity.dev`.

For direct email entry on your phone, run `pnpm dev:local` and forward the dev tunnel to port 3000. Enter an email and choose **Continue with email**. Matching emails restore the same isolated workspace; other emails use separate workspaces. Native sessions stay in SecureStore. This requires both a development client and the isolated backend, and cannot authenticate to production. Run `pnpm dev` behind the tunnel instead when testing Google sign-in.

The [release workflow](../../.github/workflows/release-mobile.yml) builds the production app against `https://myactivity.prajwal.sh` and attaches `MyActivity-mobile-<version>.apk` to a GitHub release when a `mobile-v<version>` tag is pushed. The tag must match `version` in `app.config.ts`. APK signing follows Expo's generated Android configuration; store distribution requires your release signing credentials.

EAS build profiles are in `eas.json`, linked to [@prajwal-17/myactivity](https://expo.dev/accounts/prajwal-17/projects/myactivity). The `development`, `preview`, and `production` profiles use matching OTA channels and EAS environments. Development uses the tunnel and permits isolated email entry; preview and production use the existing production backend.

Install EAS CLI and run these commands from `apps/mobile`:

```sh
eas build --platform android --profile development-apk
eas update --channel development --environment development --message "Describe the update"
# After testing:
eas update --channel production --environment production --message "Describe the update"
```

`development-apk` builds a standalone APK against the dev tunnel, so you can test uncommitted changes and OTA without pushing to GitHub. `development` builds a Metro development client instead. Use `preview` for an internal APK on the production backend and preview OTA channel. The matching EAS environment supplies the app variant, backend URL, and update channel; EAS Update does not read build-profile `env` values.

OTA checks run at launch without delaying the cached app. Downloaded JavaScript/assets apply on a later launch; an open editor is never force-reloaded. Fingerprint runtime versions prevent updates from loading against incompatible native code. Native dependency/configuration changes require a new binary.

The MyActivity identity and OTA setup require a fresh install/build before testing updates. Existing ToDo APKs cannot receive this change through OTA. Configure the renamed domains in Cloudflare before using them. Legacy preference/session keys are migrated or read as fallbacks. Native Google sign-in requires the new client; the old browser/grant endpoints have been removed.

Production/preview Google sign-in needs the updated web backend deployed first. Development testing can use the current code through the dev tunnel.

Tasks, projects, and visited weekly notes are cached per backend/account in AsyncStorage. Explicit saves enqueue durable sparse edits, including while offline. A single sync runs after edits, on reconnect/focus, and once per minute while active; no background polling runs. Failed network writes retry without losing drafts; rejected changes roll back with a retry action. Changes to the same field on different devices use the last server write. Files upload/download online after their task has synced. Sign out after pending edits finish syncing.
