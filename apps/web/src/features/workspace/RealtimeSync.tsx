import { useRealtimeSync } from './use-realtime-sync';

/** Bridges the realtime socket into the provider tree; renders nothing. */
export function RealtimeSync() {
  useRealtimeSync();
  return null;
}
