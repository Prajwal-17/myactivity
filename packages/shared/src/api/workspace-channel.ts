import {
  maxWorkspaceMessageBytes,
  workspaceMessageSchema,
  workspaceSocketPath,
  type WorkspaceCommand,
  type WorkspaceResult,
} from './workspace-protocol';

type PendingCall = (result: WorkspaceResult | Error) => void;
type Connection = {
  controller: AbortController;
  socket?: WebSocket;
  ready: Promise<void>;
  accept: () => void;
  receivedPong: boolean;
  timer?: ReturnType<typeof setTimeout>;
};

const unavailable = () =>
  new Error('The workspace connection was interrupted.');

export type WorkspaceConnectionOptions = {
  origin: string;
  account: string;
  open?: (url: string) => WebSocket | Promise<WebSocket>;
};

export class WorkspaceChannel {
  private connection: Connection | undefined;
  private pending = new Map<string, PendingCall>();
  private listeners = new Set<
    (event: 'ready' | 'changed' | 'disconnected') => void
  >();
  private enabled = false;
  private retry: ReturnType<typeof setTimeout> | undefined;
  private attempts = 0;
  private nextId = 0;

  constructor(private options: WorkspaceConnectionOptions) {}

  subscribe(listener: (event: 'ready' | 'changed' | 'disconnected') => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  setEnabled(enabled: boolean) {
    if (this.enabled === enabled) return;
    this.enabled = enabled;
    this.attempts = 0;
    if (enabled) this.connect();
    else {
      clearTimeout(this.retry);
      if (this.connection) this.disconnect(this.connection);
    }
  }

  async call(
    command: WorkspaceCommand,
    signal: AbortSignal,
  ): Promise<WorkspaceResult> {
    const connection = this.connection;
    if (!connection) throw unavailable();
    await signalRace(connection.ready, signal, connection.controller.signal);
    const requestId = String(++this.nextId);
    const message = JSON.stringify({ type: 'call', requestId, ...command });
    if (new TextEncoder().encode(message).byteLength > maxWorkspaceMessageBytes)
      return { status: 413, data: { error: 'Request is too large.' } };
    if (signal.aborted || this.connection !== connection) throw unavailable();

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => this.disconnect(connection), 30_000);
      const finish: PendingCall = (result) => {
        clearTimeout(timeout);
        this.pending.delete(requestId);
        signal.removeEventListener('abort', cancel);
        if (result instanceof Error) reject(result);
        else resolve(result);
      };
      const cancel = () => finish(unavailable());
      this.pending.set(requestId, finish);
      signal.addEventListener('abort', cancel, { once: true });
      try {
        connection.socket!.send(message);
      } catch {
        this.disconnect(connection);
      }
    });
  }

  private emit(event: 'ready' | 'changed' | 'disconnected') {
    for (const listener of this.listeners) listener(event);
  }

  private connect() {
    if (!this.enabled || this.connection) return;
    let accept!: () => void;
    const ready = new Promise<void>((resolve) => {
      accept = resolve;
    });
    const connection: Connection = {
      controller: new AbortController(),
      ready,
      accept,
      receivedPong: true,
    };
    this.connection = connection;
    connection.timer = setTimeout(() => this.disconnect(connection), 10_000);
    void this.open(connection).catch(() => this.disconnect(connection));
  }

  private async open(connection: Connection) {
    const url = new URL('/api' + workspaceSocketPath, this.options.origin);
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    url.searchParams.set('account', this.options.account);
    const opening =
      this.options.open?.(url.toString()) ?? new WebSocket(url.toString());
    const socket = opening instanceof Promise ? await opening : opening;
    if (this.connection !== connection) {
      socket.close();
      return;
    }
    connection.socket = socket;
    socket.onclose = () => this.disconnect(connection);
    socket.onerror = () => this.disconnect(connection);
    socket.onmessage = ({ data }) => {
      if (this.connection !== connection || typeof data !== 'string') return;
      if (data === 'pong') {
        connection.receivedPong = true;
        return;
      }
      let input: unknown;
      try {
        input = JSON.parse(data);
      } catch {
        this.disconnect(connection);
        return;
      }
      const parsed = workspaceMessageSchema.safeParse(input);
      if (!parsed.success) {
        this.disconnect(connection);
        return;
      }
      const message = parsed.data;
      if (message.type === 'ready') {
        this.attempts = 0;
        connection.accept();
        this.heartbeat(connection, socket);
        this.emit('ready');
      } else if (message.type === 'changed') this.emit('changed');
      else this.pending.get(message.requestId)?.(message);
    };
  }

  private heartbeat(connection: Connection, socket: WebSocket) {
    clearTimeout(connection.timer);
    connection.timer = setTimeout(() => {
      if (!connection.receivedPong) {
        this.disconnect(connection);
        return;
      }
      try {
        connection.receivedPong = false;
        socket.send('ping');
        this.heartbeat(connection, socket);
      } catch {
        this.disconnect(connection);
      }
    }, 25_000);
  }

  private disconnect(connection: Connection) {
    if (this.connection !== connection) return;
    this.connection = undefined;
    clearTimeout(connection.timer);
    connection.controller.abort();
    connection.accept();
    for (const finish of this.pending.values()) finish(unavailable());
    if (connection.socket) {
      connection.socket.onclose = null;
      connection.socket.onerror = null;
      connection.socket.onmessage = null;
      connection.socket.close();
    }
    if (!this.enabled) return;
    this.retry = setTimeout(
      () => this.connect(),
      Math.min(30_000, 500 * 2 ** this.attempts++),
    );
    this.emit('disconnected');
  }
}

function signalRace(promise: Promise<void>, ...signals: AbortSignal[]) {
  if (signals.some((signal) => signal.aborted))
    return Promise.reject(unavailable());
  return new Promise<void>((resolve, reject) => {
    const cleanup = () => {
      for (const signal of signals) signal.removeEventListener('abort', cancel);
    };
    const cancel = () => {
      cleanup();
      reject(unavailable());
    };
    for (const signal of signals)
      signal.addEventListener('abort', cancel, { once: true });
    void promise.then(() => {
      cleanup();
      resolve();
    });
  });
}
