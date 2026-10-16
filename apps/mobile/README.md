# ToDo mobile

Expo Router app for iOS and Android, sharing the web backend and `@todo/shared` code.

From the repository root:

```sh
cp apps/mobile/.env.example apps/mobile/.env
pnpm dev:local
```

In another terminal, set `EXPO_PUBLIC_API_URL=http://localhost:3000` in `apps/mobile/.env`, then run:

```sh
pnpm --filter @todo/mobile dev:go
```

For an Android emulator or USB device, forward the local backend with `adb reverse tcp:3000 tcp:3000`. Email entry is available only in development against the isolated backend. Expo web can use `pnpm --filter @todo/mobile exec expo start --web --port 8081`.

For Google sign-in, point `EXPO_PUBLIC_API_URL` to the updated HTTPS backend. The example uses `https://todo-dev-tunnel.prajwal.sh`. Installed apps return through `prajwal-todo://auth-callback`; Expo Go uses its project link. The backend exchanges a single-use grant for a SecureStore session.

```sh
pnpm --filter @todo/mobile android  # Android SDK required
pnpm --filter @todo/mobile ios      # macOS and Xcode required
pnpm --filter @todo/mobile dev      # Installed development client
pnpm --filter @todo/mobile test
pnpm --filter @todo/mobile export
```

Run the [Android development workflow](../../.github/workflows/mobile-dev-build.yaml) manually in Actions. Select the branch and set `api_url` (default: `https://todo-dev-tunnel.prajwal.sh`). Download `todo--dev-<commit>.apk` and install with `adb install -r <apk>`. This standalone **ToDo Dev** app needs neither Metro nor Expo Go and uses the separate package `com.prajwal.todo.dev` and callback `prajwal-todo-dev://auth-callback`.

For direct email entry on your phone, run `pnpm dev:local` and forward the dev tunnel to port 3000. Enter an email and choose **Continue with email**. Matching emails restore the same isolated workspace; other emails use separate workspaces. Native sessions stay in SecureStore. This requires both a development client and the isolated backend, and cannot authenticate to production. Run `pnpm dev` behind the tunnel instead when testing Google sign-in.

The [release workflow](../../.github/workflows/release-mobile.yml) builds the production app against `https://todo.prajwal.sh` and attaches `ToDo-mobile-<version>.apk` to a GitHub release when a `mobile-v<version>` tag is pushed. The tag must match `version` in `app.config.ts`. APK signing follows Expo's generated Android configuration; store distribution requires your release signing credentials.

EAS build profiles are in `eas.json`. Production builds require `EXPO_PUBLIC_API_URL` to be an HTTPS backend origin.
