import { Link } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { getLocalWorkspace, undoPlannerDeletion, useStore } from '@/src/store';
import { Button } from '@/src/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/src/components/ui/popover';

export function SyncStatus() {
  const pending = useStore((state) => state.pendingCount);
  const online = useStore((state) => state.online);
  const error = useStore((state) => state.syncError);
  const failures = useStore((state) => state.failures);
  const staged = useStore((state) => state.stagedDeletes);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const refresh = () => setNow(Date.now());
    refresh();
    const cutoffs = staged.map((item) =>
      window.setTimeout(refresh, Math.max(0, item.notBefore - Date.now()) + 25),
    );
    return () => cutoffs.forEach((timer) => window.clearTimeout(timer));
  }, [staged]);
  if (!pending && online && !error && !failures.length) return null;
  const status = failures.length
    ? 'Changes need review'
    : staged.length
      ? staged.some((item) => item.notBefore > now)
        ? 'Task deleted'
        : 'Pending deletion'
      : !online
        ? pending
          ? 'Saved on device · Offline'
          : 'Offline'
        : error
          ? 'Sync paused'
          : 'Syncing…';
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          aria-label={`Sync details · ${status}`}
        >
          {status}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="space-y-2">
        <h2 className="text-sm font-medium">Sync details</h2>
        <p className="text-xs text-muted-foreground">{status}</p>
        {staged.map((item) => (
          <div
            key={item.id}
            className="flex items-center justify-between gap-2 text-sm"
          >
            <span className="min-w-0 truncate">{item.title}</span>
            {now < item.notBefore && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => void undoPlannerDeletion(item.id)}
              >
                Undo
              </Button>
            )}
          </div>
        ))}
        {failures
          .filter((item) => item.write.kind !== 'note')
          .map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-2 text-sm"
            >
              <span>{item.message}</span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void getLocalWorkspace().retry(item)}
              >
                Retry
              </Button>
            </div>
          ))}
        {failures.some((item) => item.write.kind === 'note') && (
          <p className="text-sm">
            <Link className="text-primary-text" to="/notes">
              Review note drafts
            </Link>
          </p>
        )}
        {online && error && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => void useStore.getState().refresh()}
          >
            Retry sync
          </Button>
        )}
      </PopoverContent>
    </Popover>
  );
}
