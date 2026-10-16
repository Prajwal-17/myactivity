# Dependency compatibility patches

## react-native-draggable-flatlist 4.0.3

React Native 0.86 warns when a changing task list accesses
`InteractionManager.runAfterInteractions`. Replace that deferred reset with
`requestIdleCallback`, supported by the app's native runtime, with a timer
fallback for browsers without that API. The callback and drag-state reset
stay the same. The patch covers the native TypeScript entry
point and both published JavaScript entry points.

`pnpm-workspace.yaml` registers the version-specific patch and the lockfile
records its hash. `pnpm install --frozen-lockfile` applies it automatically.
Recheck or remove the patch when upgrading the dependency to an upstream release
that no longer uses the deprecated API.
