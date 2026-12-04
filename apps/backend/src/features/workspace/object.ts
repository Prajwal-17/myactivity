import { DurableObject } from 'cloudflare:workers';
import { and, eq, gt } from 'drizzle-orm';
import { getDb } from '@/db';
import { session, user } from '@/db/schema';
import { ApiError } from '@/src/http';
import { apiFailure, type WorkspaceSession } from '@/src/request';
import {
  maxWorkspaceMessageBytes,
  workspaceCallSchema,
  workspaceOperations,
  type WorkspaceCommand,
  type WorkspaceMessage,
  type WorkspaceResult,
} from '@myactivity/shared/api/workspace-protocol';
import { isAllowedUser } from '../auth/owner';
import { workspaceHandlers } from './commands';
import { cleanTrashFiles } from '@/src/data/resources';

function send(socket: WebSocket, message: WorkspaceMessage) {
  try {
    socket.send(JSON.stringify(message));
  } catch {
    // The client reconnects and refreshes its account snapshot.
  }
}

export class WorkspaceObject extends DurableObject<Cloudflare.Env> {
  #tail: Promise<void> = Promise.resolve();

  constructor(ctx: DurableObjectState, env: Cloudflare.Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(
      new WebSocketRequestResponsePair('ping', 'pong'),
    );
  }

  fetch(request: Request) {
    // The Worker constructs these internal headers from the verified session.
    const account = request.headers.get('X-Workspace-Account');
    const sessionId = request.headers.get('X-Workspace-Session');
    if (!account || !sessionId || this.ctx.id.name !== account)
      return new Response('Unauthorized', { status: 401 });

    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({
      account,
      sessionId,
      local: request.headers.get('X-Workspace-Local') === '1',
    } satisfies WorkspaceSession);
    send(server, { type: 'ready' });
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(socket: WebSocket, message: string | ArrayBuffer) {
    if (typeof message !== 'string') {
      socket.close(1003, 'Expected JSON');
      return;
    }
    if (
      message.length > maxWorkspaceMessageBytes ||
      new TextEncoder().encode(message).byteLength > maxWorkspaceMessageBytes
    ) {
      socket.close(1009, 'Message too large');
      return;
    }
    let input: unknown;
    try {
      input = JSON.parse(message);
    } catch {
      socket.close(1007, 'Invalid JSON');
      return;
    }
    const parsed = workspaceCallSchema.safeParse(input);
    if (!parsed.success) {
      socket.close(1008, 'Invalid workspace request');
      return;
    }
    const credential = socket.deserializeAttachment() as WorkspaceSession;
    const result = await this.#execute(credential, parsed.data, socket);
    send(socket, {
      type: 'result',
      requestId: parsed.data.requestId,
      ...result,
    });
    if (result.status === 401) socket.close(4001, 'Session expired');
  }

  webSocketClose(socket: WebSocket, code: number) {
    const reserved = code === 1005 || code === 1006 || code === 1015;
    socket.close(reserved ? 1000 : code);
  }

  async execute(credential: WorkspaceSession, command: WorkspaceCommand) {
    const result = await this.#execute(credential, command);
    return Response.json(result.data, { status: result.status });
  }

  notify() {
    this.#broadcast();
  }

  async alarm() {
    const account = this.ctx.id.name;
    if (!account) return;
    await this.#serialize(async () => {
      if (
        await cleanTrashFiles(
          getDb(this.env.MYACTIVITY_DB),
          this.env.TASK_ATTACHMENTS,
          account,
        )
      )
        await this.ctx.storage.setAlarm(Date.now() + 1000);
    });
  }

  #broadcast(except?: WebSocket) {
    for (const socket of this.ctx.getWebSockets())
      if (socket !== except) send(socket, { type: 'changed' });
  }

  async #execute(
    credential: WorkspaceSession,
    command: WorkspaceCommand,
    socket?: WebSocket,
  ) {
    const run = async (): Promise<WorkspaceResult> => {
      try {
        const account = await this.#activeAccount(credential);
        if (
          command.operation === 'taskTrashEmpty' ||
          command.operation === 'taskPurge'
        )
          await this.ctx.storage.setAlarm(Date.now() + 1000);
        const response = await workspaceHandlers[command.operation]({
          env: this.env,
          user: account,
          params: { ...command.params, id: command.params.id ?? '' },
          body: command.body,
        });
        const data: unknown = await response.json();
        if (
          response.ok &&
          workspaceOperations[command.operation].method !== 'GET'
        )
          this.#broadcast(socket);
        return { status: response.status, data };
      } catch (error) {
        return apiFailure(error, { operation: command.operation });
      }
    };
    return this.#serialize(run);
  }

  #serialize<T>(run: () => Promise<T>) {
    // D1 remains authoritative. Serialize commands so related writes in a
    // workspace cannot overlap across tabs, devices, or older HTTP clients.
    const result = this.#tail.then(run);
    this.#tail = result.then(
      () => {},
      () => {},
    );
    return result;
  }

  async #activeAccount(credential: WorkspaceSession) {
    if (!credential || this.ctx.id.name !== credential.account)
      throw new ApiError(401, 'Please sign in to continue.');
    const account = await getDb(this.env.MYACTIVITY_DB)
      .select({
        id: user.id,
        email: user.email,
        emailVerified: user.emailVerified,
      })
      .from(session)
      .innerJoin(user, eq(session.userId, user.id))
      .where(
        and(
          eq(session.id, credential.sessionId),
          eq(user.id, credential.account),
          gt(session.expiresAt, new Date()),
        ),
      )
      .get();
    const isolated =
      typeof __LOCAL_DEV__ !== 'undefined' &&
      __LOCAL_DEV__ &&
      this.env.LOCAL_DEV_MODE === 'isolated-local' &&
      this.env.NODE_ENV === 'development' &&
      credential.local;
    if (
      !account ||
      (!isolated && !isAllowedUser(account, this.env.OWNER_EMAILS))
    )
      throw new ApiError(401, 'Please sign in to continue.');
    return account;
  }
}
