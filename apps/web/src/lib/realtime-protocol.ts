// Notify-only realtime protocol shared by the WorkspaceRoom Durable Object and
// the web client (plans/07 §2). The socket never carries workspace data: a
// `changed` message only tells the client to run its existing `sync()`, so the
// REST outbox stays the single tested write path.

export type RealtimeClientMessage =
  | { type: 'hello'; rev?: number }
  | { type: 'ping' };

export type RealtimeServerMessage =
  | { type: 'ready'; rev: number }
  | { type: 'changed'; rev: number }
  | { type: 'pong' };

export function encodeRealtimeMessage(
  message: RealtimeClientMessage | RealtimeServerMessage,
): string {
  return JSON.stringify(message);
}

export function decodeRealtimeClientMessage(
  data: unknown,
): RealtimeClientMessage | null {
  if (typeof data !== 'string') return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(data);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
    return null;
  const type = (parsed as { type?: unknown }).type;
  if (type === 'ping') return { type: 'ping' };
  if (type !== 'hello') return null;
  const rev = (parsed as { rev?: unknown }).rev;
  return {
    type: 'hello',
    ...(typeof rev === 'number' && Number.isInteger(rev) && rev >= 0
      ? { rev }
      : {}),
  };
}

export function decodeRealtimeServerMessage(
  data: unknown,
): RealtimeServerMessage | null {
  if (typeof data !== 'string') return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(data);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
    return null;
  const type = (parsed as { type?: unknown }).type;
  const rev = (parsed as { rev?: unknown }).rev;
  if (type === 'pong') return { type: 'pong' };
  if (
    (type === 'ready' || type === 'changed') &&
    typeof rev === 'number' &&
    Number.isInteger(rev) &&
    rev >= 0
  )
    return { type, rev };
  return null;
}

/**
 * The WorkspaceRoom's testable core: a monotonic notify counter with the
 * messages each event produces. The revision is a counter, not a data store —
 * clients always answer `changed` with a full sync().
 */
export function createWorkspaceRoomState() {
  let revision = 0;
  return {
    get revision() {
      return revision;
    },
    /** Sent when a socket is accepted (or the client says hello). */
    ready(): RealtimeServerMessage {
      return { type: 'ready', rev: revision };
    },
    /** Sent after a committed REST mutation; bumps and fans out to every socket. */
    changed(): RealtimeServerMessage {
      revision += 1;
      return { type: 'changed', rev: revision };
    },
  };
}

export type RealtimeBackoffOptions = {
  base?: number;
  max?: number;
  jitter?: () => number;
};

/**
 * Reconnect delays for the client socket: capped exponential backoff
 * (1s → 30s) with jitter so simultaneous tabs do not stampede.
 */
export function createReconnectBackoff(options: RealtimeBackoffOptions = {}) {
  const base = options.base ?? 1_000;
  const max = options.max ?? 30_000;
  const jitter = options.jitter ?? Math.random;
  let attempt = 0;
  return {
    get attempt() {
      return attempt;
    },
    reset() {
      attempt = 0;
    },
    next(): number {
      const exponential = Math.min(max, base * 2 ** attempt);
      attempt += 1;
      return Math.round(exponential * (0.85 + 0.3 * jitter()));
    },
  };
}
