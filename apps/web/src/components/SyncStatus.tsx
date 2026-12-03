import { useEffect } from 'react';
import { getLocalWorkspace, useStore } from '../store';
import { SpinnerGap } from './ui/icons';

export function SyncStatus() {
  const count = useStore((state) => state.pendingCount);
  const online = useStore((state) => state.online);
  const error = useStore((state) => state.syncError);
  const failure = useStore((state) => state.failures[0]);
  const refresh = useStore((state) => state.refresh);
  useEffect(() => {
    if (!count) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [count]);
  return (
    <output
      data-sync-status
      className="fixed bottom-[calc(var(--workspace-action-height)+1rem)] end-4 z-40 flex flex-col items-end gap-2 text-xs text-muted-foreground max-[761px]:bottom-[calc(76px+env(safe-area-inset-bottom))] max-[761px]:end-3"
      aria-live="polite"
      aria-atomic="true"
    >
      {failure && (
        <button
          type="button"
          className="rounded-[10px] border border-border bg-popover px-3 py-2 font-medium text-foreground"
          onClick={() => void getLocalWorkspace().retry(failure)}
        >
          Couldn’t sync · Retry
        </button>
      )}
      {count > 0 &&
        (!online || error ? (
          <span className="flex items-center gap-2 rounded-[10px] border border-border bg-popover px-3 py-2">
            {online ? 'Sync paused' : 'Offline'} · {count}{' '}
            {count === 1 ? 'change' : 'changes'} saved on this device
            {online && (
              <button
                type="button"
                className="font-medium text-foreground underline underline-offset-2"
                onClick={() => void refresh()}
              >
                Retry
              </button>
            )}
          </span>
        ) : (
          <span className="flex items-center gap-2 rounded-[10px] border border-border bg-popover px-3 py-2">
            <SpinnerGap className="size-3.5 animate-spin motion-reduce:animate-none" />
            Saving {count === 1 ? 'change' : `${count} changes`}…
          </span>
        ))}
    </output>
  );
}
