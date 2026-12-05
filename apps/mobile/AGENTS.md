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

Open Today after sign-in and on normal launch. Today, Upcoming, and Lists are the primary destinations. Keep Inbox, Anytime, and Someday distinct. Use the shared selectors and date keys for workspace filtering and scheduling. Keep legacy Week and Someday links working through Upcoming and Lists.

Keep one bottom-right capture action on task screens, independent completion and title controls, and a trailing subtask disclosure only on parents. New tasks require Add, and the task and draft subtasks queue together. Existing tasks and projects autosave sparse edits. Flush pending editor changes on dismissal and backgrounding, retain failed drafts for retry, and keep recoverable state scoped to the backend and account.

Native Google uses Credential Manager or the iOS Google SDK and a Better Auth ID-token exchange. Workspace data uses account/backend-scoped AsyncStorage and native credentials use SecureStore. Account changes clear queries and cached private files. Stage draft attachments locally and upload them when their task exists on the server.

Android Back follows stack and visited-tab history, after the keyboard or overlay dismisses. Direct links return to a relevant parent. Only the Today root without history may exit. Keep system Back on the guarded navigation path. Use Inter for custom text, with readable task titles and smaller metadata. Long-pressing the task title starts reordering. Keep 48 dp touch targets and support system text scaling.

Generate native colors from the website tokens in `packages/shared/src/design-tokens/styles/tokens.css`. Use safe areas, accessible labels, scalable text, reduced motion, and keyboard-reachable form actions. Keep native navigation/platform controls and use web fallbacks only where needed. Preserve the owned primitive license notice in `NOTICE.md`.

EAS Update uses fingerprint runtimes and separate development, preview, and production channels. Build APKs with Gradle in GitHub Actions and distribute through GitHub Releases; Expo hosts OTA updates only. Publish OTA with the matching EAS Update environment. Keep one permanent production signing key in GitHub secrets; never use a debug key for production releases. Development clients must never use a preview/production channel. Preserve cached startup, automatic recovery, and durable local writes. Apply updates without force-reloading an open editor.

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
