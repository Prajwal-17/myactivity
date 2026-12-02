import { useEffect } from 'react';
import { toast } from 'sonner';
import { useStore } from '../store';

export function SyncStatus() {
  const count = useStore((state) => state.pendingCount);
  const error = useStore((state) => state.syncError);
  const refresh = useStore((state) => state.refresh);
  useEffect(() => {
    if (!count) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [count]);
  const pending = count > 0;
  useEffect(() => {
    if (!error || !pending) return;
    toast.error('Couldn’t sync your changes', {
      id: 'workspace-sync-error',
      description: 'Your changes are saved on this device.',
      action: { label: 'Retry', onClick: () => void refresh() },
    });
  }, [error, pending, refresh]);
  useEffect(() => {
    if (!count) toast.dismiss('workspace-sync-error');
  }, [count]);
  return null;
}
