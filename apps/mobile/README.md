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

For Google sign-in, point `EXPO_PUBLIC_API_URL` to the updated HTTPS backend. The example uses `https://todo-dev-tunnel.prajwal.sh`. Installed apps return through `prajwal-myactivity://auth-callback`; Expo Go uses its project link. The backend exchanges a single-use grant for a SecureStore session.

```sh
pnpm --filter @myactivity/mobile android  # Android SDK required
pnpm --filter @myactivity/mobile ios      # macOS and Xcode required
pnpm --filter @myactivity/mobile dev      # Installed development client
pnpm --filter @myactivity/mobile test
pnpm --filter @myactivity/mobile export
```

Run the [Android development workflow](../../.github/workflows/mobile-dev-build.yaml) manually in Actions. Select the branch and set `api_url` (default: `https://todo-dev-tunnel.prajwal.sh`). Download `myactivity--dev-<commit>.apk` and install with `adb install -r <apk>`. This standalone **MyActivity Dev** app needs neither Metro nor Expo Go and uses the separate package `com.prajwal.myactivity.dev` and callback `prajwal-myactivity-dev://auth-callback`.

For direct email entry on your phone, run `pnpm dev:local` and forward the dev tunnel to port 3000. Enter an email and choose **Continue with email**. Matching emails restore the same isolated workspace; other emails use separate workspaces. Native sessions stay in SecureStore. This requires both a development client and the isolated backend, and cannot authenticate to production. Run `pnpm dev` behind the tunnel instead when testing Google sign-in.

The [release workflow](../../.github/workflows/release-mobile.yml) builds the production app against `https://todo.prajwal.sh` and attaches `MyActivity-mobile-<version>.apk` to a GitHub release when a `mobile-v<version>` tag is pushed. The tag must match `version` in `app.config.ts`. APK signing follows Expo's generated Android configuration; store distribution requires your release signing credentials.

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

The MyActivity identity and OTA setup require a fresh install/build before testing updates. Existing ToDo APKs cannot receive this change through OTA. Backend URLs and persistent storage keys are retained; the backend accepts both old and new app callbacks during the transition.

Production/preview Google sign-in needs the updated web backend deployed first. Development testing can use the current code through the dev tunnel.
