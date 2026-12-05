# Mobile app

Follow the root `AGENTS.md`. This app uses Expo SDK 58, Expo Router, React Native, Uniwind, TanStack Query, Gesture Handler, and Reanimated.

## Structure

- `src/app`: thin Expo Router routes and root provider composition.
- `src/navigation`: root navigation and authenticated route guards.
- `src/features/<feature>`: screens, feature components, and hooks. Task/project editor modules live in their feature's `editor` folder; native Google sign-in and credentials live in `features/auth/session`.
- `src/components`: reusable app components; `src/components/ui` holds owned primitives.
- `src/providers`: context/provider composition and appearance.
- `src/lib`: platform configuration and general utilities.

Keep screen composition separate from persistence and lifecycle logic. Extract cohesive modules rather than arbitrary line-sized fragments. Use platform suffixes for iOS/Android/web differences. Avoid creating barrels just to rename imports.

## Behavior

Preserve Someday, numbered Week, Projects, and Profile. Keep one bottom-right floating task capture action on task screens, a trailing subtask count/disclosure only on parents, long-press reordering, and repeatable inline subtasks. New tasks and their draft subtasks save together. Forms save explicitly, retain failed drafts, and guard dismissal. Native Google uses Credential Manager/iOS Google SDK and a Better Auth ID-token exchange; workspace data uses account/backend-scoped AsyncStorage. Native credentials use SecureStore; account changes clear queries and cached private files.

Android Back follows stack and visited-tab history. Screens opened without history return to their workspace; only the Week root without history may exit. Keep system Back on the guarded navigation path. Typography uses a mobile hierarchy, with readable task text and smaller secondary labels; adjust visible control density independently of touch targets and system font scaling.

Use shared design tokens, safe areas, accessible labels, scalable text, reduced motion, and keyboard-reachable form actions. Keep native navigation/platform controls and use web fallbacks only where needed. Preserve the owned primitive license notice in `NOTICE.md`.

EAS Update uses fingerprint runtimes and separate development, preview, and production channels. Build APKs with Gradle in GitHub Actions and distribute through GitHub Releases; Expo hosts OTA updates only. Publish OTA with the matching EAS Update environment. Keep one permanent production signing key in GitHub secrets; never use a debug key for production releases. Development clients must never use a preview/production channel. Preserve cached startup, automatic recovery, and explicit saves; do not force-reload an editor to apply an update.

## Checks

From the repository root:

```sh
pnpm --filter @myactivity/mobile check
pnpm --filter @myactivity/mobile lint
pnpm --filter @myactivity/mobile test
pnpm --filter @myactivity/mobile exec expo install --check
pnpm --filter @myactivity/mobile export
```

Keep mobile tests limited to important auth and task behavior. Verify changed interactions in the running app when possible; exports alone do not verify physical-device gestures, keyboards, or iOS behavior. Keep screenshots and test output untracked. Do not add Python harnesses or dependency patches to this app.
