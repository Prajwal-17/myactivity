# Native ToDo

## Setup and accounts

Install dependencies at the repository root with Node 24 and pnpm 12.4.1. Copy `apps/mobile/.env.example` to `apps/mobile/.env` and set `EXPO_PUBLIC_API_URL` to an HTTPS origin serving this repository's authenticated backend. Do not include `/api`. This value is public and bundled into the app; never put OAuth secrets in an `EXPO_PUBLIC_` variable.

Start or deploy the updated Better Auth backend first. It preserves Google authentication, the verified account allowlist, database session expiry, request origin checks, and per-user authorization on tasks, projects, notes, and attachments. Production app returns use the fixed `prajwal-todo://auth-callback` address. Keep the existing Google web OAuth client and backend callback URL; a separate Google native client is not needed for this browser-based flow.

For Expo Go, run `pnpm dev:go` and scan its QR code on the same Wi-Fi. No native build is needed for the browser-based Google flow. Installed development builds remain available with `pnpm android` / `pnpm ios`, followed by `pnpm dev:mobile`. Devices must reach the HTTPS backend. The web-only loopback development session does not authenticate a phone. Production account credentials are not included in the repository.

### Local development with the existing tunnel

The setup follows the same separation as Voxtype: a local Metro server and a backend exposed through the existing named Cloudflare tunnel. Expo Go uses its current project link for the final app handoff; installed builds use their registered scheme.

- Web and backend: `http://localhost:3000` (`pnpm dev`).
- Public web, API, and authentication: `https://todo-dev-tunnel.prajwal.sh`.
- Mobile API origin: `EXPO_PUBLIC_API_URL=https://todo-dev-tunnel.prajwal.sh` in `apps/mobile/.env`.
- Backend auth origin: `BETTER_AUTH_URL=https://todo-dev-tunnel.prajwal.sh` in `apps/web/.dev.vars`.
- Local Metro: port 8081 (`pnpm dev:go` for Expo Go, `pnpm dev:mobile` for an installed development client).
- Google OAuth authorized redirect: `https://todo-dev-tunnel.prajwal.sh/api/auth/callback/google`.
- Installed app return: `prajwal-todo://auth-callback`.
- Expo Go return: the current Metro project link, e.g. `exp://<computer-IP>:8081/--/auth-callback`. This is the final app handoff, not the Google Console redirect.

The ToDo entry in `~/.cloudflared/config.yml` points every path to the backend. Preserve the other hostnames and the final catch-all:

```yaml
- hostname: todo-dev-tunnel.prajwal.sh
  service: http://localhost:3000
```

Run from the repository root:

```sh
pnpm db:local   # First setup: apply local backend migrations.
pnpm dev        # Start web + backend on port 3000.
# Separate terminal: start the existing named tunnel.
cloudflared tunnel --config ~/.cloudflared/config.yml run 2b80c704-55a2-43ae-8f6a-f7b66e56533f
# Expo Go, no native build:
pnpm dev:go
# Alternatively, with the Android SDK and a USB debugging device available:
pnpm android    # Build/install the ToDo development app and start Metro.
# For subsequent sessions with the development app already installed:
pnpm dev:mobile
```

Metro stays local. Use the same Wi-Fi, or connect the phone over USB and run `adb reverse tcp:8081 tcp:8081`. Open the QR code in Expo Go when using `pnpm dev:go`; open the installed **ToDo** app for `pnpm dev:mobile`. Google always returns to the existing HTTPS tunnel callback. Like Voxtype, the browser then visits `/api/mobile-auth/callback`, which sends a two-minute, single-use grant to the app. Expo Go returns are enabled only in authenticated development mode, for this computer’s Metro addresses on port 8081 or the `prajwal-17` Expo account’s `*-prajwal-17-8081.exp.direct` project links. Restart the backend if its IP changes. No new public domain is needed.

Use `pnpm dev` for authenticated phone development; `pnpm dev:local` is the separate loopback-only email sign-in mode. Check `https://todo-dev-tunnel.prajwal.sh/health` for `{"status":"ok"}`. This checks backend reachability, not Google account authorization.

### Expo web browser checks

Run `pnpm --filter @todo/mobile exec expo start --web --lan` and open `http://localhost:8081` on this computer. The local browser preview uses `http://localhost:3000` for API and authentication, with Google's already-authorized redirect `http://localhost:3000/api/auth/callback/google`. It returns to `http://localhost:8081/auth-callback`. Keeping both local sites on localhost lets the browser retain OAuth state and session cookies when third-party cookies are blocked. Native apps, including Expo Go, continue to use `EXPO_PUBLIC_API_URL` and the tunnel callback listed above.

Expo web uses browser cookies, confirmation dialogs, online/offline events, and date/time controls. Native retains SecureStore and native controls. Production web bundles use the configured API origin.

The authenticated development backend allows browser API requests from Metro on port 8081 at localhost and this computer's network addresses. Vinext's development origin check, API request checks, Better Auth, and credentialed CORS use that explicit list. Restart the backend if the computer's IP changes. Production builds and isolated local mode receive no additional client origins. HTTPS development cookies allow cross-site requests from the explicit Expo origins; the localhost preview above also works with third-party cookies blocked.

## Architecture and compatibility

The app uses Expo SDK 57 and the SDK's bundled versions of React, React Native, Expo Router, Gesture Handler, Reanimated/Worklets, keyboard controller, date/time picker, safe areas, and Expo modules. Use `pnpm --filter @todo/mobile exec expo install <native-package>` for changes and run `expo install --check` afterward. When the Expo API is unavailable, `EXPO_OFFLINE=1` uses the installed SDK's compatibility map; it cannot validate remote directory metadata.

Uniwind is configured through Metro and shares the token package. React Native Reusables' Uniwind components are owned source files; `NOTICE.md` records their MIT attribution. The mobile React version is intentionally separate from the existing web version. Shared packages have no React runtime dependency; query definitions depend on TanStack Query Core types, so the web React version cannot enter the native hook tree through shared code. Expo's Metro/autolinking resolves the mobile React installation.

`pnpm peers check` still reports optional Expo server-rendering `react-server-dom-webpack` peer warnings across web React 19.3 and native SDK React 19.2.3. Mobile retains the SDK-pinned React; SDK version checks and duplicate native-module checks pass. Native uses neither React Server Components nor an Expo web server. These results do not mean that all peer checks pass.

Forms use React Hook Form with the same Zod write schemas the backend validates. Native pickers, navigation stacks, modal sheets, system alerts, document picking, SecureStore, file transfer, and share sheets stay inside the app. Markdown uses `react-native-markdown-display`; its older Markdown parser needs the explicitly declared portable `punycode` dependency in `pnpm-workspace.yaml` for Metro. Markdown checklist changes map back to exact source lines, excluding fenced code.

The shared optimistic sync engine orders dependent writes, allows independent saves, acknowledges partial success, and rolls back only failed changes. Retry rebases the remaining sparse edits on current state. Moving a task to another parent preserves its children. Dates and times remain in Asia/Kolkata, matching existing accounts. Drag handles reorder task lists; the task editor also provides accessible Move up/Move down actions, project/parent changes, and native scheduling. Project boards use To do/Done; Week boards use seven date columns. Board moves between dates/projects happen through scheduling and the project picker.

## Native design

`DESIGN.md` remains the visual authority. The native app extends the same task workflows with the shared off-white/graphite surfaces, restrained lime actions, independent green completion, chromatic project labels, and flat task rows. `packages/design-tokens` supplies native sRGB equivalents of the web palette and the shared spacing and motion values. Bundled Geist Regular, Medium, and Semibold preserve the task-first hierarchy; workspace headings use 25 logical pixels, task editor titles 24, and ordinary editable text 16.

Expo Router stacks and the Someday, Week, and Projects tabs provide native navigation. Task editing uses a modal on Android and an expandable form sheet on iOS; project and weekly-note editing use focused modals. Android avoids native form-sheet dismissal, which can bypass the unsaved-draft guard and leave native and JavaScript navigation state out of sync. System project and date/time pickers, alerts, document pickers, and share sheets handle platform interactions. Appearance offers System, Light, and Dark with a saved preference. The current native icon implementation uses Lucide; `DESIGN.md` specifies Phosphor, so this remains a disclosed implementation difference rather than a change to the design authority.

Shared buttons, fields, and checkbox hit areas are at least 48 logical pixels; flat task rows have a 56-pixel minimum. Week cells retain minimum widths of 44 on iOS and 48 on Android, with horizontal scrolling when seven cells cannot fit. Editors keep Save and Cancel outside the central content scroll region, respect safe areas, and use native keyboard avoidance with Android window resizing. Save progress and Retry stay local to the affected operation; drafts and unrelated changes are preserved after failure.

Press feedback scales to 0.98 over 140 ms with the shared ease-out. Week swipes use restrained finger tracking and a 180 ms return; reduced motion removes these spatial effects while preserving the actions. Reduced-motion stack navigation uses a fade.

These adaptations were checked in source, including tokens, navigation, native primitives, task rows, editors, and the week strip. No approved native comp or native screenshots were supplied, and no native design detector ran. Review disposition is limited to code scope; visual appearance, accessibility behavior, keyboard reachability, and motion still require the device checks below.

## Session and disconnected behavior

Native sign-in follows Voxtype’s grant handoff: `/api/mobile-auth/start` begins Google OAuth in the browser, the existing `/api/auth/callback/google` finishes it on the same backend, and `/api/mobile-auth/callback` returns a short-lived grant and device state. The grant is hashed at rest, expires after two minutes, and can be exchanged once at `/api/auth/one-time-token/verify`. The browser return, root URL listener, and callback route share one exchange, including cold app starts and late Android redirects. SecureStore persists the pending device state and the exchanged signed session token in a backend-specific namespace. Native API calls and file transfers send that token as a Bearer credential. Browser preview authentication continues to use browser cookies. Session restoration verifies the session and calls `/api/me` to enforce authorization. A server 401 removes the account boundary; a connection error shows Retry and does not masquerade as sign-out. Private query keys include the verified user ID. Each account mounts a fresh QueryClient and sync controller; leaving the account cancels queries, clears memory, and removes downloaded private files. Delayed writes are guarded against a changed account.

No task database or mutation queue is persisted to disk. While disconnected, previously loaded data stays readable in the current app process; writes, new fetches, uploads, and downloads are disabled. Unsaved editor drafts stay in memory while the editor remains open and require explicit Save after reconnecting. The app never silently replays an offline write. Sign-out requires connectivity so the backend session can be revoked. Failed saves retain the draft or expose Retry, and unrelated optimistic changes remain intact.

Files use authenticated headers rather than session tokens in URLs. Uploads use the backend's existing 30 MB limit and content-type checks. Images have pinch/pan, explicit zoom/reset controls, and a native modal; documents open through the system share sheet. Downloads stay in per-account cache directories, cleared when that account boundary ends. Attachment query failures retain known indicators and expose Retry.

## EAS builds

The default application IDs are `com.prajwal.todo`; the scheme is `prajwal-todo`. Confirm these IDs against your Apple/Google registrations before the first store release. Phone layouts are the primary release target; iPad support is disabled. Android larger screens, split-screen, and landscape still need device review.

From `apps/mobile`, use an authenticated EAS CLI:

```sh
npx eas-cli@latest init
# Set EXPO_PUBLIC_API_URL in the matching EAS environment before building.
npx eas-cli@latest build --profile development --platform all
npx eas-cli@latest build --profile preview --platform all
npx eas-cli@latest build --profile production --platform all
```

Commit the real EAS project ID written by `eas init`; no placeholder project or signing credentials are committed. `development` produces a development client, `preview` uses internal distribution/APK, and `production` increments the remote application version. Use EAS environment variables for the backend origin. App-store signing, provisioning, account access, and submission belong to the release owner.

## Verification and release acceptance

The implementation was checked with shared/web/mobile TypeScript, lint, unit tests, web browser scenarios, production web build, native Metro/Hermes exports, and Expo prebuild. See the PR for exact results and any environment-limited checks. A JavaScript export and generated native project do not verify a signed native binary.

Before store release, run the following on a release/preview build on an iPhone and an Android phone, including an older Android device. Record OS/device/build versions and screenshots in the PR:

| Area | Required device checks |
| --- | --- |
| Authentication | Google browser return/cancel, denied account, cold launch restoration, expired session, sign-out, account A → B without stale tasks/files |
| Tasks | Create/edit/delete, nested task moves, completion/Undo, ordering/Move up/down, date/time removal, project changes, list/board, archived projects |
| Notes | Markdown headings/links/code/tables/checklists, weekly plan/review Save, unsaved navigation guard, failed save and Retry |
| Files | Image and document pick, 30 MB rejection, cancellation, failed reads/uploads/downloads, image pinch/pan/zoom, share, delete, sign-out during transfer |
| Connectivity | Launch offline, lose network while saving, partial failure, reconnect, Retry, foreground refresh |
| Layout | Both themes, VoiceOver/TalkBack, largest supported text size, keyboard and pinned Save/Cancel, safe areas, landscape and Android Back |
| Motion | Reduced Motion/Remove animations, interrupt presses and week swipes, drag responsiveness, image gestures, haptic timing |

No physical device, iOS Simulator, Android emulator, Google OAuth account, or EAS signing credentials were available in the implementation environment. Those behaviors must not be treated as verified by the compile and browser checks. No signed native build or store submission was performed.
