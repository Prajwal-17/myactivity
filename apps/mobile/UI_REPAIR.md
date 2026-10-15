# Native UI implementation and evidence

This pass updates the existing implementation on PR #23. It extends the incumbent ToDo world in `PRODUCT.md` and `DESIGN.md`; no replacement visual identity or approved native comp was introduced. The product mode is **Operate**: the first numbered Week viewport should expose the native header, compact dated week strip, and actual tasks without an intervening dashboard.

## Implemented contract

| Surface | Source-backed implementation |
| --- | --- |
| Identity | Bundled Geist, shared off-white/graphite semantic surfaces, restrained lime actions, independent green completion, small project hues, flat wrapping task rows. Native content icons remain Lucide; native tabs use platform symbols. The web icon authority remains Phosphor. |
| Navigation and capture | Four Expo Router native tabs: Someday, numbered Week, Projects, Profile. Each has its own native stack. Android has one bottom-right task FAB above navigation; iOS has a header Add task action. |
| Week | Header followed by a compact actual month/day range with year, Monday–Sunday dated strip, and selected-day tasks. Day cells have 48-pixel minimum widths and 64-pixel minimum heights. Narrow widths/larger text enable horizontal day scrolling; page options retain previous/next/today. List/board and completed visibility use native menus. |
| Task editor | Compact native header, borderless wrapping 24-pixel title, inline project/date/time metadata, unboxed notes, searchable project/parent selection sheets, and a single central content scroll region. Existing links, subtasks, attachments, ordering, and failed-save recovery remain available. |
| Project and weekly editors | Focused project form with color choices and native archive switch; weekly plan/review with one unframed Markdown writing surface and compact Edit/Preview actions. Shared footer contains Cancel, local status, and Save. |
| Editor presentation | Android uses normal native-stack card pushes; iOS uses full-screen native modals. Keyboard-controller avoidance accounts for native header height; safe-area padding and a footer outside the scroll region implement actions above the IME. Runtime keyboard reachability remains unverified. |
| Native controls | `@expo/ui` native menus, date/time controls, appearance picker, and archive switch. Android owns Compose menu/date/time hosts, including popup surfaces, text/clock, and selected colors; date selection maps Material UTC calendar days to the selected wall-clock day, and time uses 12-hour Done/Cancel dialogs. The iOS date/time wrapper holds changes in a local draft; Cancel dismisses and Done commits. |
| Appearance | Persisted System/Light/Dark preference; resolved Uniwind theme supplies utilities and native color props. React Native Appearance mirrors the preference. Navigation, native-control hosts, keyboard appearance, SystemUI background, status bar, and Android navigation-bar icon style use that theme. |
| Motion | Reanimated CSS transition API for 140 ms press feedback to scale 0.98 with shared ease-out. Gesture Handler/Reanimated track the week strip at 20% of finger travel; a 48-pixel drag or intentional flick changes one week, with a 300 ms return. Reduced motion removes scaling/spatial tracking and uses stack fades. `motion/react` remains web-only. |
| UI ownership | Owned React Native Reusables primitives, Uniwind third-party safe-area adapter, TanStack Query account caches, and Expo Router native stacks. No native DOM motion dependency was added. |
| Restore and draft exits | One 15-second deadline/AbortController covers credential reads and both session requests. `useDraftGuard` commits the disabled removal guard before dispatching an approved exit. Cached task/project refs retain the mounted editor through optimistic deletion. Repeated save/delete navigation still needs native runtime checks. |

## Token source and contrast

`packages/design-tokens/tokens.css` is canonical. The generator produces `packages/design-tokens/native.css` for Uniwind and `packages/design-tokens/src/colors.generated.ts` for direct style props, so native utilities and native controls share the same sRGB conversion. It resolves semantic aliases and alpha. Regenerate and verify from the repository root:

```sh
node packages/design-tokens/scripts/native-colors.mjs
node packages/design-tokens/scripts/native-colors.mjs --check
```

The light project-blue token keeps its established hue/chroma and changes OKLCH lightness from 0.55 to 0.547 to clear the tested 4.5:1 small-text contrast threshold in generated sRGB. The matching light token in `DESIGN.md` records this correction; all other incumbent web tokens remain unchanged. Mobile contrast tests cover the implemented theme combinations. This is a token-level check, not rendered accessibility acceptance. The pre-existing missing `.impeccable/design.json` sidecar was not created for this extension of the incumbent world.

## Verification and limits

| Check | Result and limit |
| --- | --- |
| Toolchain and frozen install | GitHub CI run 38796120430 on commit `8e682fa` passed `pnpm install --frozen-lockfile` using the repository-pinned pnpm 12.4.1. The local host uses 11.19.0; local results alone do not verify the pin. |
| Repository TypeScript and lint | `pnpm exec turbo run check lint`: passed, 10 tasks before the SDK patch followup; root check/lint also passed CI at `8e682fa`. Includes native token freshness. All 10 post-patch root tasks also passed locally. |
| Unit and browser tests | `pnpm test:unit`: 107 local cases passed before the SDK patch — 69 web, 6 API-client, 32 mobile in 9 mobile files. CI at `8e682fa` passed full `pnpm test`, including the web browser suite. After the patch, all 32 mobile cases pass. These results do not establish native device interaction or production authentication. |
| Production web build | `pnpm build:web`: passed. Build success does not establish production-account behavior. |
| iOS and Android export | `pnpm mobile:export`: Metro/Hermes exports passed for both platforms after the SDK patch, including the cached-project ref, Android date/time host, and week-range refinements. No signed binary was built. |
| Expo compatibility | CI's online `pnpm --filter @todo/mobile exec expo install --check` failed at `8e682fa` because the official map expected Expo 57.0.30, Router 57.0.28, and `@expo/ui` 57.0.25. Those patches are now installed. The post-patch `EXPO_OFFLINE=1` installed-map check passes; online compatibility and the complete CI rerun remain pending. |
| Local web reference | Audited the actual local web UI with a synthetic two-project/six-task account at 390 and 1440 pixels in both themes: 13 captures in the session's `web-audit` directory. This records incumbent identity only, not authenticated production or native rendering. |
| Prebuild | Not rerun in this UI pass. Earlier branch documentation refers to the original implementation's prebuild checks. |

The SDK followup updates only compatible official dependency patches and their lockfile resolution, including pnpm's version-specific release-age exemptions for related Expo patches. It adds no new visual authority. CI run 38796120430 verifies the pinned install, root checks, and full test suite at `8e682fa`; its failed online compatibility step means the overall workflow was not green. Do not treat the installed-map pass as a successful online rerun.

## Evidence gate remains open

The Impeccable finish reviewer returned **recapture** (`pr23-finish-review.md` in the session work directory). Valid native captures were absent, so its evidence gate stopped the review before source, fidelity, craft, or ship approval. **Native visual acceptance and signoff have not passed.** No native design detector ran.

Both API 36 and API 30 Android software-emulator attempts encountered SystemUI ANRs. API 30 booted and installed Expo Go after slow dex compilation without KVM; launching the project timed out at the Android launcher. There is no usable app capture or app JavaScript runtime validation. iOS Simulator is unavailable on this Linux host. Compile checks, exports, source descriptions, local web screenshots, and broken/blank emulator output cannot substitute for native evidence. Physical devices, production Google OAuth, EAS builds/signing, and store delivery remain unverified.

## Manual validation still required

Record device/OS/build and valid full-device captures in both themes, with the first viewport at its actual top. Include populated numbered Week with complete native header, dated strip, actual tasks, platform capture action, tabs, status/navigation surfaces, and safe areas. Include affected task editor with keyboard open, selection sheets, Projects, project form, Profile, and weekly review. Cover every shipped device class; do not accept blank or black renderer regions.

- [ ] System/Light/Dark and persistence, OS appearance changes, canvas/headers/tabs, native menus/date pickers/appearance picker/switch, keyboard, status bar, Android navigation bar, and safe areas agree.
- [ ] Task/project/weekly Save and Cancel remain reachable above the keyboard; long titles/notes scroll within one content region. Test Android Back, iOS dismissal, Keep editing, Discard, failed save/Retry, and repeated open/save/delete without native removal warnings.
- [ ] Search/select/reopen project and parent choices; verify selected and empty search states, archived-project retention, and iOS date/time Cancel/Done across multiple wheel changes.
- [ ] Populated, empty, loading, failure/Retry, launch-offline, loaded-offline, reconnect, and partial-save states retain expected content and drafts. Test list/board, completion/Undo, nesting, moves, and archived projects.
- [ ] Production Google OAuth return/cancel, cold restore, timeout/Retry, expiration, sign-out, and account switching expose no stale tasks or private files.
- [ ] Native file pick/upload/download/delete/share, image gestures, limits/cancellation/errors, and sign-out during transfer preserve authorization and recovery.
- [ ] Font scale 1.3 and larger, VoiceOver/TalkBack names/order/states, contrast, reduced motion, interrupted presses/week swipes, landscape, and an older Android phone remain usable.

Completion of this checklist and a full finish re-review are outstanding; this document records implementation and verification limits, not release approval.
