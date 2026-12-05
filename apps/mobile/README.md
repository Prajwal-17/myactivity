# MyActivity mobile

Expo Router app for iOS and Android targeting Expo SDK 58 and [Expo Go 58.0.5](https://github.com/expo/expo-go-releases/releases/tag/Expo-Go-58.0.5), sharing the web backend and `@myactivity/shared` code.

From the repository root:

```sh
pnpm dev
```

In another terminal, run:

```sh
pnpm --filter @myactivity/mobile dev:go
```

Scan the QR code with Expo Go. The default mobile API URL is
`https://myactivity-dev-tunnel.prajwal.sh`; make sure the Cloudflare tunnel is
running and forwards that hostname to `http://localhost:5173`. If `apps/mobile/.env`
exists, its `EXPO_PUBLIC_API_URL` must use that origin too. Web and mobile use
the same local database when signed in with the same email. The tunnel must be
available from the phone, and the phone must be able to reach Metro on port 8081.
Expo web can use `pnpm --filter @myactivity/mobile exec expo start --web --port 8081`.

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

For direct email entry on your phone, run `pnpm dev` and forward the dev tunnel to port 5173. Enter an email and choose **Continue with email**. Matching emails restore the same isolated workspace; other emails use separate workspaces. Native sessions stay in SecureStore. Expo Go and development clients support this against the local backend; production builds use Google sign-in.

The [release workflow](../../.github/workflows/release-mobile.yml) builds a standalone production APK with Gradle on GitHub runners against `https://myactivity.prajwal.sh`. Pushing `mobile-v<version>` attaches `MyActivity-mobile-<version>.apk` to a GitHub Release for direct download and installation. The tag must match `version` in `app.config.ts` and `package.json`. Increment `android.versionCode` in `app.config.ts` for each new APK release. There is no Play Store submission or EAS Build dependency. To retry a failed release with updated CI configuration, run the release workflow from `master` and provide the existing `release_tag`; this builds that tag without moving it.

Before the first production release, create a permanent Android signing keystore and back it up privately. Configure these GitHub repository Actions secrets:

- `ANDROID_KEYSTORE_BASE64`: base64-encoded keystore file.
- `ANDROID_KEYSTORE_PASSWORD`: keystore password.
- `ANDROID_KEY_ALIAS`: signing key alias.
- `ANDROID_KEY_PASSWORD`: signing key password.

The workflow signs and verifies the APK before uploading it. Keep the same key for every release so Android can update the installed app without uninstalling it. If you already distributed a production APK, reuse its signing key. Register this certificate's SHA-1 in the production Android Google OAuth client. Development APKs use Expo's generated debug signing certificate and the separate `.dev` OAuth client. No Play Console or Expo build credentials are needed. See [Android app signing](https://developer.android.com/studio/publish/app-signing) for keystore creation and certificate inspection.

Expo is used only for OTA hosting through [@prajwal-17/myactivity](https://expo.dev/accounts/prajwal-17/projects/myactivity). The update URL, fingerprint runtime, and channel header are configured directly in `app.config.ts`, which also supports [builds outside EAS Build](https://docs.expo.dev/eas-update/getting-started/). No `eas.json` build/submit profiles are needed.

Install EAS CLI and run from `apps/mobile`:

For UI/JavaScript-only updates, keep `version` and `android.versionCode` at the installed APK's values. The fingerprint includes these values; bump them when preparing a new APK release.

```sh
eas update --platform android --channel development --environment development --message "Describe the update"
# After testing:
eas update --platform android --channel production --environment production --message "Describe the update"
```

Set the public values in each EAS Update environment to match the GitHub APK's configuration:

| Variable                           | Development                   | Production                      |
| ---------------------------------- | ----------------------------- | ------------------------------- |
| `APP_VARIANT`                      | `development`                 | `production`                    |
| `MYACTIVITY_UPDATE_CHANNEL`        | `development`                 | `production`                    |
| `EXPO_PUBLIC_API_URL`              | The workflow's `api_url`      | `https://myactivity.prajwal.sh` |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | GitHub `GOOGLE_WEB_CLIENT_ID` | GitHub `GOOGLE_WEB_CLIENT_ID`   |

Development uses the tunnel and permits isolated email entry. Production uses the production backend. If a dev APK uses a custom URL, match it when publishing that APK's OTA update. Keep native configuration and public OAuth IDs identical between the binary and its updates so their fingerprints match. The reserved preview channel is available for future testing but has no build workflow.

OTA checks run at launch without delaying the cached app. Downloaded JavaScript/assets apply on a later launch; an open editor is never force-reloaded. Fingerprint runtime versions prevent updates from loading against incompatible native code. Native dependency/configuration changes require a new binary.

The MyActivity identity and OTA setup require a fresh install/build before testing updates. Existing ToDo APKs cannot receive this change through OTA. Configure the renamed domains in Cloudflare before using them. Legacy preference/session keys are migrated or read as fallbacks. Native Google sign-in requires the new client; the old browser/grant endpoints have been removed.

Production/preview Google sign-in needs the updated web backend deployed first. Development testing can use the current code through the dev tunnel.

Tasks and projects are cached per backend/account in AsyncStorage. Explicit saves enqueue durable sparse edits, including while offline. The workspace syncs after edits, on reconnect, and when the server reports a change. Failed network writes retry without losing drafts; rejected changes roll back with a retry action. Changes to the same field on different devices use the last server write. Files upload/download online after their task has synced. Sign out after pending edits finish syncing.
