import { useEffect } from 'react';
import { useStore } from '../store';
import { SpinnerGap } from './ui/icons';

export function SyncStatus() {
  const count = useStore((state) => state.pendingCount);
  useEffect(() => {
    if (!count) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [count]);
  return (
    <output className="sync-status" aria-live="polite" aria-atomic="true">
      {count > 0 && (
        <span>
          <SpinnerGap className="size-3.5 animate-spin motion-reduce:animate-none" />
          Saving {count === 1 ? 'change' : `${count} changes`}…
        </span>
      )}
    </output>
  );
}
