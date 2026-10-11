import { usePlanningWrites } from '@/src/features/planning/pending-writes';
import { useEffect } from 'react';
import { useStore } from '../store';
import { SpinnerGap } from './ui/icons';

export function SyncStatus() {
  const planningCount = usePlanningWrites((s) => s.count);
  const taskCount = useStore((state) => state.pendingCount);
  const count = taskCount + planningCount;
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
      className="pointer-events-none fixed bottom-5 right-5 z-40 text-xs text-muted-foreground max-[760px]:bottom-[calc(76px+env(safe-area-inset-bottom))] max-[760px]:left-4 max-[760px]:right-auto"
      aria-live="polite"
      aria-atomic="true"
    >
      {count > 0 && (
        <span className="flex items-center gap-2 rounded-[10px] border border-border bg-popover px-3 py-2">
          <SpinnerGap className="size-3.5 animate-spin motion-reduce:animate-none" />
          Saving {count === 1 ? 'change' : `${count} changes`}…
        </span>
      )}
    </output>
  );
}
