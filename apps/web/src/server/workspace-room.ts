import { DurableObject } from 'cloudflare:workers';
import {
  createWorkspaceRoomState,
  decodeRealtimeClientMessage,
  encodeRealtimeMessage,
} from '../lib/realtime-protocol';

// The runtime replies to keep-alive pings without waking this DO out of
// hibernation, so idle connections cost nothing (plans/07 §6).
const keepAlivePair = new WebSocketRequestResponsePair(
  '{"type":"ping"}',
  '{"type":"pong"}',
);

/**
 * One room per user (`idFromName(userId)`). It owns every WebSocket of that
 * user and fans out `{"type":"changed"}` after committed REST mutations. It
 * stores no workspace data; the D1 database stays the source of truth.
 */
export class WorkspaceRoom extends DurableObject<Cloudflare.Env> {
  private state = createWorkspaceRoomState();

  /** Hono validates the session, then forwards the Upgrade request here. */
  override async fetch(request: Request): Promise<Response> {
    if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket')
      return Response.json(
        { error: 'Expected a WebSocket upgrade.' },
        { status: 426, headers: { 'Cache-Control': 'no-store' } },
      );
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.setWebSocketAutoResponse(keepAlivePair);
    this.ctx.acceptWebSocket(server);
    server.send(encodeRealtimeMessage(this.state.ready()));
    return new Response(null, { status: 101, webSocket: client });
  }

  /** Broadcast a committed change to every connected socket of this user. */
  async broadcastChanged(): Promise<void> {
    const message = encodeRealtimeMessage(this.state.changed());
    for (const socket of this.ctx.getWebSockets()) {
      try {
        socket.send(message);
      } catch {
        // A dying socket must not block the fan-out; the client's own
        // close/reconnect handles it.
      }
    }
  }

  override async webSocketMessage(
    ws: WebSocket,
    message: string | ArrayBuffer,
  ): Promise<void> {
    const parsed = decodeRealtimeClientMessage(message);
    if (!parsed) return;
    if (parsed.type === 'ping') {
      // Normally handled by the auto-response pair without waking this DO.
      ws.send(encodeRealtimeMessage({ type: 'pong' }));
      return;
    }
    // `hello` is informational in the notify-only protocol; re-announcing the
    // current revision keeps the handshake symmetric for future revisions.
    ws.send(encodeRealtimeMessage(this.state.ready()));
  }

  override async webSocketClose(ws: WebSocket): Promise<void> {
    ws.close();
  }
}
