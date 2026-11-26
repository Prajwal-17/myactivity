import { useEffect } from 'react';
import {
  createReconnectBackoff,
  decodeRealtimeServerMessage,
  encodeRealtimeMessage,
} from '@/src/lib/realtime-protocol';
import { useStore } from '@/src/store';

// The socket is only an accelerator for the sync schedule (plans/07 §4):
// writes still go through the REST outbox, and focus/online/minute-timer
// triggers stay as fallbacks. The AGENTS.md invariant applies to the socket
// too — it must never keep syncing while the tab is hidden or offline.
const CHANGED_DEBOUNCE_MS = 150;
const KEEP_ALIVE_MS = 30_000;

function visible() {
  return document.visibilityState === 'visible';
}

/**
 * Holds one WebSocket per tab against `/api/realtime` while the workspace is
 * ready, online and visible. A `changed` notification debounces into the
 * existing single-flight `sync()`; closes on hidden/offline and reconnects
 * with capped exponential backoff.
 */
export function useRealtimeSync() {
  const mode = useStore((state) => state.mode);
  const userId = useStore((state) => state.user?.id ?? null);
  const online = useStore((state) => state.online);

  useEffect(() => {
    if (mode !== 'account' || !userId || !online) return;

    const backoff = createReconnectBackoff();
    let socket: WebSocket | null = null;
    let disposed = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
    let keepAlive: ReturnType<typeof setInterval> | undefined;
    let changedTimer: ReturnType<typeof setTimeout> | undefined;

    const stopKeepAlive = () => {
      clearInterval(keepAlive);
      keepAlive = undefined;
    };
    const close = () => {
      const closing = socket;
      socket = null;
      stopKeepAlive();
      if (closing) {
        closing.onclose = null;
        closing.onerror = null;
        closing.onmessage = null;
        closing.onopen = null;
        try {
          closing.close();
        } catch {
          // A socket that never opened cannot be closed.
        }
      }
    };
    const scheduleReconnect = () => {
      if (disposed || reconnectTimer || !visible()) return;
      reconnectTimer = setTimeout(() => {
        reconnectTimer = undefined;
        open();
      }, backoff.next());
    };
    // A queued `changed` must not sync while paused; the visibility/online
    // transitions run the schedule's own sync instead.
    const syncChanged = () => {
      if (!visible() || !navigator.onLine) return;
      void useStore.getState().refresh();
    };
    const onMessage = (event: MessageEvent) => {
      const message = decodeRealtimeServerMessage(event.data);
      if (!message) return;
      if (message.type === 'ready') backoff.reset();
      else if (message.type === 'changed') {
        clearTimeout(changedTimer);
        changedTimer = setTimeout(syncChanged, CHANGED_DEBOUNCE_MS);
      }
    };
    const open = () => {
      if (disposed || socket || !visible() || !navigator.onLine) return;
      const url = new URL('/api/realtime', window.location.href);
      url.protocol = url.protocol.replace('http', 'ws');
      let opened: WebSocket;
      try {
        opened = new WebSocket(url);
      } catch {
        // Unreachable or blocked sockets degrade to the fallback triggers.
        scheduleReconnect();
        return;
      }
      socket = opened;
      opened.onopen = () => {
        backoff.reset();
        stopKeepAlive();
        keepAlive = setInterval(() => {
          try {
            // Matches the DO's auto-response pair without waking it.
            opened.send(encodeRealtimeMessage({ type: 'ping' }));
          } catch {
            // onclose handles the dead socket.
          }
        }, KEEP_ALIVE_MS);
      };
      opened.onmessage = onMessage;
      opened.onclose = () => {
        if (socket === opened) socket = null;
        stopKeepAlive();
        // Failed reconnects stay quiet: the minute timer keeps syncing.
        scheduleReconnect();
      };
      opened.onerror = () => {
        // onclose always follows; nothing to do here.
      };
    };
    const reevaluate = () => {
      if (disposed) return;
      if (visible() && navigator.onLine) {
        if (!socket && !reconnectTimer) open();
      } else {
        clearTimeout(reconnectTimer);
        reconnectTimer = undefined;
        close();
      }
    };

    document.addEventListener('visibilitychange', reevaluate);
    reevaluate();
    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', reevaluate);
      clearTimeout(reconnectTimer);
      clearTimeout(changedTimer);
      stopKeepAlive();
      close();
    };
  }, [mode, userId, online]);
}
