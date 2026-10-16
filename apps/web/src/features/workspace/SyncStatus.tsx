import { getLocalWorkspace, useStore } from '@/src/store';

export function SyncStatus() {
  const pending = useStore((state) => state.pendingCount);
  const online = useStore((state) => state.online);
  const error = useStore((state) => state.syncError);
  const failures = useStore((state) => state.failures);
  if (!pending && online && !error && !failures.length) return null;
  return (
    <button
      type="button"
      className="rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-secondary"
      aria-live="polite"
      onClick={() => {
        if (failures[0]) void getLocalWorkspace().retry(failures[0]);
        else void useStore.getState().refresh();
      }}
    >
      {failures.length
        ? 'Couldn’t sync · Retry'
        : !online
          ? pending
            ? 'Saved on device · Offline'
            : 'Offline'
          : error
            ? 'Sync paused · Retry'
            : 'Syncing…'}
    </button>
  );
}
