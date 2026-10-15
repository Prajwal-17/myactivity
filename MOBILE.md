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

The app uses Expo SDK 57 and the SDK's bundled versions of React, React Native, Expo Router, Gesture Handler, Reanimated/Worklets, keyboard controller, safe areas, and Expo modules. `@expo/ui` supplies native menus, date/time controls, appearance pickers, and switches. Use `pnpm --filter @todo/mobile exec expo install <native-package>` for changes and run `expo install --check` afterward. When the Expo API is unavailable, `EXPO_OFFLINE=1` uses the installed SDK's compatibility map; it cannot validate remote directory metadata.

The current SDK compatibility followup installs Expo 57.0.30, Expo Router 57.0.28, and `@expo/ui` 57.0.25. These official patch updates address the newer online compatibility map reported by CI; pnpm also added version-specific release-age exemptions for the related official Expo patches. They do not change the native visual authority.

Uniwind is configured through Metro and shares the token package. Third-party safe-area views use the owned `withUniwind` adapter so utility styles reach the native view. React Native Reusables' Uniwind components are owned source files; `NOTICE.md` records their MIT attribution. TanStack Query owns server-data reads and account-scoped caches. The mobile React version is intentionally separate from the existing web version. Shared packages have no React runtime dependency; query definitions depend on TanStack Query Core types, so the web React version cannot enter the native hook tree through shared code. Expo's Metro/autolinking resolves the mobile React installation.

`pnpm peers check` still reports optional Expo server-rendering `react-server-dom-webpack` peer warnings across web React 19.3 and native SDK React 19.2.3. Mobile retains the SDK-pinned React; SDK version checks and duplicate native-module checks pass. Native uses neither React Server Components nor an Expo web server. These results do not mean that all peer checks pass.

Forms use React Hook Form with the same Zod write schemas the backend validates. Native pickers, navigation stacks, modal sheets, system alerts, document picking, SecureStore, file transfer, and share sheets stay inside the app. Markdown uses `react-native-markdown-display`; its older Markdown parser needs the explicitly declared portable `punycode` dependency in `pnpm-workspace.yaml` for Metro. Markdown checklist changes map back to exact source lines, excluding fenced code.

The shared optimistic sync engine orders dependent writes, allows independent saves, acknowledges partial success, and rolls back only failed changes. Retry rebases the remaining sparse edits on current state. Moving a task to another parent preserves its children. Dates and times remain in Asia/Kolkata, matching existing accounts. Drag handles reorder task lists; the task editor also provides accessible Move up/Move down actions, project/parent changes, and native scheduling. Project boards use To do/Done; Week boards use seven date columns. Board moves between dates/projects happen through scheduling and the project picker.

## Native design

`DESIGN.md` remains the visual authority, with a scoped native addendum. The native app extends the same task workflows with off-white/graphite surfaces, restrained lime actions, independent green completion, small chromatic project labels, and flat wrapping task rows. This extends the incumbent visual identity; no new comp or identity was adopted. Bundled Geist Regular, Medium, and Semibold preserve the task-first hierarchy: native workspace headers and task editor titles use 24 logical pixels, ordinary editable text 16, and list task titles 15 with a 22-pixel line height.

`packages/design-tokens/tokens.css` is the canonical shared palette. `node packages/design-tokens/scripts/native-colors.mjs` generates both `native.css` for Uniwind and `src/colors.generated.ts` for native style props; run it with `--check` to detect stale output. The generator converts OKLCH to sRGB and preserves alpha and semantic aliases. The shared light project-blue lightness was adjusted from 0.55 to 0.547 to clear the tested 4.5:1 small-text contrast threshold after conversion; this is a contrast correction within the existing hue.

Expo Router native tabs expose four destinations: Someday, the numbered Week, Projects, and Profile. Each tab owns a native stack. The Week first viewport puts the native header above a compact actual month/day range with year, the Monday–Sunday dated strip, and the selected day's actual tasks. Android has one bottom-right floating Add task action above the tab bar; iOS puts Add task in the native header. Page options use native menus. The strip has 48-pixel minimum cell widths and 64-pixel minimum heights; narrow screens or larger text switch it to horizontal scrolling, with previous/next week available from page options.

Task, project, and weekly-note editors use normal stack pushes on Android and full-screen native modals on iOS. Their native headers remain compact; task metadata sits beneath the borderless wrapping title, notes are unboxed writing surfaces, and project and parent-task choices open searchable selection sheets. The iOS date/time wrapper keeps wheel/calendar changes local until Done; Cancel dismisses without committing. Native alerts, document pickers, and share sheets handle the remaining platform interactions.

Android date/time dialogs own their `@expo/ui` Compose host and shared theme colors, including popup surfaces, clock/text, and selected states, with explicit Done/Cancel and 12-hour time. Date selection maps Material's UTC calendar days back to the chosen wall-clock day so device time zones cannot shift the scheduled date.

Shared buttons, fields, and checkbox hit areas are at least 48 logical pixels; flat task rows have a 56-pixel minimum. Editors place Save and Cancel outside one central content scroll region and use keyboard-controller avoidance with the native header offset and safe-area padding. This implements the pinned footer above the IME; actual reachability still requires device validation. `useDraftGuard` disables the native removal guard in a committed render before dispatching an approved save/discard exit. Cached task/project records keep mounted editors alive through optimistic removal. Save progress and Retry stay local to the affected operation; drafts and unrelated changes are preserved after failure.

Appearance offers persisted System, Light, and Dark choices. The resolved Uniwind theme supplies utility classes and native color props; the preference is mirrored into React Native Appearance for system controls. Navigation headers, native tabs/menus/pickers, keyboard appearance, SystemUI background, status bar, and Android navigation-bar icon style follow the same theme. System mode follows OS appearance changes. Native uses platform tab symbols and Lucide content icons; the incumbent web system retains Phosphor.

Reanimated drives native press feedback through its CSS transition API: scale 0.98 over 140 ms with the shared ease-out. Gesture Handler and Reanimated track week swipes at 20% of finger travel; a 48-pixel drag or intentional flick changes one week, followed by a restrained 300 ms return. Reduced motion removes press scaling and spatial swipe tracking while retaining actions; stack transitions use a fade. The web system's `motion/react` guidance applies to web only; no native DOM motion library is used.

These are source-backed implementation descriptions. The Impeccable finish review returned **recapture** because valid native screenshots were missing; its evidence gate remains open, and no source, fidelity, craft, or ship approval occurred. No native design detector ran. See `apps/mobile/UI_REPAIR.md` for this pass's evidence and exact limits.

## Session and disconnected behavior

Native sign-in follows Voxtype’s grant handoff: `/api/mobile-auth/start` begins Google OAuth in the browser, the existing `/api/auth/callback/google` finishes it on the same backend, and `/api/mobile-auth/callback` returns a short-lived grant and device state. The grant is hashed at rest, expires after two minutes, and can be exchanged once at `/api/auth/one-time-token/verify`. The browser return, root URL listener, and callback route share one exchange, including cold app starts and late Android redirects. SecureStore persists the pending device state and the exchanged signed session token in a backend-specific namespace. Native API calls and file transfers send that token as a Bearer credential. Browser preview authentication continues to use browser cookies. Session restoration verifies the session and calls `/api/me` to enforce authorization. A single 15-second deadline covers credential reads and both session requests, aborting request work and exposing a recoverable connection error if restoration stalls. A server 401 removes the account boundary; a connection error shows Retry and does not masquerade as sign-out. Private query keys include the verified user ID. Each account mounts a fresh QueryClient and sync controller; leaving the account cancels queries, clears memory, and removes downloaded private files. Delayed writes are guarded against a changed account.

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

Before the SDK patch followup, this UI pass passed repository TypeScript/lint (10 Turbo tasks), 107 local unit tests (69 web, 6 API-client, 32 mobile across 9 mobile files), the production web build, and iOS/Android Metro/Hermes exports. Canonical native-token freshness and contrast checks passed. GitHub CI run 38796120430 on commit `8e682fa` then passed the repository-pinned pnpm 12.4.1 frozen install, root check/lint, and full `pnpm test`, including the web browser suite. Local checks used host pnpm 11.19.0; the pinned toolchain is verified by that CI install rather than by the local host.

That CI run failed the online `expo install --check`: the official compatibility map expected Expo 57.0.30, Expo Router 57.0.28, and `@expo/ui` 57.0.25. Those compatible patch updates are now installed. The local installed-map check, 32 mobile tests, and iOS/Android Metro/Hermes exports pass after the patch; all 10 post-patch root check/lint tasks pass, and online compatibility/CI rerun acceptance remains pending. The whole workflow is not yet green. Reproduce checks with `pnpm exec turbo run check lint`, `pnpm test`, `pnpm build:web`, `pnpm mobile:export`, and `pnpm --filter @todo/mobile exec expo install --check`; the offline variant checks only the installed SDK map.

Earlier branch documentation recorded Expo prebuild for the original implementation; prebuild was not rerun for this UI pass. An export does not verify a native binary or its rendering.

The incumbent web identity was inspected locally at 390- and 1440-pixel widths in both themes using a synthetic account with two projects and six tasks (13 captures). This was not an authenticated production-browser check and does not establish native appearance. Valid native captures are still missing. The finish review's disposition is **recapture**; its evidence gate remains open, with no native visual acceptance or completed signoff.

Before store release, run the following on a release/preview build on an iPhone and an Android phone, including an older Android device. Record OS/device/build versions and screenshots in the PR:

| Area | Required device checks |
| --- | --- |
| Authentication | Google browser return/cancel, denied account, cold launch restoration, expired session, sign-out, account A → B without stale tasks/files |
| Tasks | Create/edit/delete, nested task moves, completion/Undo, ordering/Move up/down, date/time removal, project changes, list/board, archived projects |
| Notes | Markdown headings/links/code/tables/checklists, weekly plan/review Save, failed save and Retry; Back/Cancel Keep editing and Discard; repeated open/save/delete without native removal warnings |
| Files | Image and document pick, 30 MB rejection, cancellation, failed reads/uploads/downloads, image pinch/pan/zoom, share, delete, sign-out during transfer |
| Connectivity | Launch offline, lose network while saving, partial failure, reconnect, Retry, foreground refresh |
| Layout | System/Light/Dark across canvas, headers, tabs, menus, pickers, keyboard, status/navigation surfaces; VoiceOver/TalkBack; font scale 1.3 and larger; pinned Save/Cancel with keyboard open; safe areas, landscape, Android Back |
| Selections and states | Search/select/reopen project and parent choices; iOS date/time Cancel/Done; populated, empty, loading, failure/Retry, and offline screens |
| Motion | Reduced Motion/Remove animations, interrupt presses and week swipes, drag responsiveness, image gestures, haptic timing |

No usable native app capture or app JavaScript runtime validation has been obtained in this pass. Both API 36 and API 30 Android software-emulator attempts encountered SystemUI ANRs. API 30 booted and installed Expo Go after slow dex compilation without KVM; launching the project timed out at the Android launcher. iOS Simulator is unavailable on this Linux host. Physical-device behavior, production Google OAuth, accessibility, keyboard/motion behavior, EAS signing, and store submission remain unverified. This work updates the implementation on PR #23; it is not a signed build or store release.
