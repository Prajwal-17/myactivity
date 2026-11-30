import type { WorkspaceChannel } from './workspace-channel';
import type { LocalWorkspace } from './local-workspace';

/** Drain the durable outbox on local edits, reconnects, and server notifications. */
export function connectWorkspace(
  local: Pick<LocalWorkspace, 'sync' | 'onChange' | 'error'>,
  channel: WorkspaceChannel,
  checkSession: () => Promise<unknown>,
) {
  let ready = false;
  let enabled = false;
  let running = false;
  let requested = false;
  let retries = 0;
  let checkedSession = false;
  let retry: ReturnType<typeof setTimeout> | undefined;

  const request = () => {
    if (!enabled || !ready) return;
    if (running) {
      requested = true;
      return;
    }
    clearTimeout(retry);
    running = true;
    void local.sync().then(() => {
      running = false;
      if (!enabled || !ready) return;
      if (requested && !local.error) {
        requested = false;
        request();
      } else if (local.error) {
        retry = setTimeout(request, Math.min(30_000, 1000 * 2 ** retries++));
      } else retries = 0;
    });
  };

  local.onChange = request;
  const unsubscribe = channel.subscribe((event) => {
    if (event === 'disconnected') {
      ready = false;
      clearTimeout(retry);
      // Publish the connection failure and preserve pending writes for reconnect.
      if (enabled) {
        void local.sync();
        if (!checkedSession) {
          checkedSession = true;
          void checkSession().catch(() => {});
        }
      }
      return;
    }
    if (event === 'ready') {
      ready = true;
      checkedSession = false;
      retries = 0;
    }
    request();
  });

  return {
    request,
    setState(active: boolean, online: boolean) {
      const next = active && online;
      if (enabled === next) return;
      enabled = next;
      if (!enabled) {
        ready = false;
        checkedSession = false;
        requested = false;
        clearTimeout(retry);
      }
      channel.setEnabled(enabled);
    },
    stop() {
      enabled = false;
      ready = false;
      clearTimeout(retry);
      unsubscribe();
      local.onChange = null;
      channel.setEnabled(false);
    },
  };
}
