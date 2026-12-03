import type { Page, Request, Route } from 'playwright';
import {
  workspaceCallSchema,
  workspaceMessageSchema,
  workspaceOperations,
  workspaceSocketPath,
  type WorkspaceCall,
} from '@myactivity/shared/api/workspace-protocol';

type MockRoute = {
  request: () => Pick<
    Request,
    'url' | 'method' | 'postDataJSON' | 'postDataBuffer' | 'headers'
  >;
  fulfill: Route['fulfill'];
};

type Result = { call: WorkspaceCall; status: number };

const listeners = new WeakMap<Page, Set<(result: Result) => void>>();

function publish(page: Page, result: Result) {
  for (const listener of listeners.get(page) ?? []) listener(result);
}

export async function mockWorkspace(
  page: Page,
  handler: (route: MockRoute) => void | Promise<void>,
) {
  await page.route((url) => url.pathname.startsWith('/api/'), handler);
  await page.routeWebSocket(
    (url) => url.pathname === '/api' + workspaceSocketPath,
    (socket) => {
      socket.onMessage(async (message) => {
        if (message === 'ping') {
          socket.send('pong');
          return;
        }
        const call = workspaceCallSchema.parse(JSON.parse(String(message)));
        const operation = workspaceOperations[call.operation];
        const url = new URL(socket.url());
        url.protocol = url.protocol === 'wss:' ? 'https:' : 'http:';
        url.pathname =
          '/api' +
          operation.path.replace(
            ':id',
            encodeURIComponent(call.params.id ?? ''),
          );
        url.search = '';
        if (call.params.projectId)
          url.searchParams.set('projectId', call.params.projectId);
        await handler({
          request: () => ({
            url: () => url.toString(),
            method: () => operation.method,
            postDataJSON: () => call.body ?? null,
            postDataBuffer: () =>
              call.body ? Buffer.from(JSON.stringify(call.body)) : null,
            headers: () => ({ 'content-type': 'application/json' }),
          }),
          fulfill: async (options) => {
            const status = options?.status ?? 200;
            socket.send(
              JSON.stringify({
                type: 'result',
                requestId: call.requestId,
                status,
                data: options?.json ?? null,
              }),
            );
            publish(page, { call, status });
          },
        });
      });
      socket.send(JSON.stringify({ type: 'ready' }));
    },
  );
}

export function observeWorkspace(page: Page) {
  page.on('websocket', (socket) => {
    if (new URL(socket.url()).pathname !== '/api' + workspaceSocketPath) return;
    const calls = new Map<string, WorkspaceCall>();
    socket.on('framesent', ({ payload }) => {
      if (typeof payload !== 'string' || payload === 'ping') return;
      const parsed = workspaceCallSchema.safeParse(JSON.parse(payload));
      if (parsed.success) calls.set(parsed.data.requestId, parsed.data);
    });
    socket.on('framereceived', ({ payload }) => {
      if (typeof payload !== 'string' || payload === 'pong') return;
      const parsed = workspaceMessageSchema.safeParse(JSON.parse(payload));
      if (!parsed.success || parsed.data.type !== 'result') return;
      const call = calls.get(parsed.data.requestId);
      if (call) publish(page, { call, status: parsed.data.status });
      calls.delete(parsed.data.requestId);
    });
  });
}

export function waitForWorkspaceResult(
  page: Page,
  matches: (call: WorkspaceCall) => boolean,
) {
  const active = listeners.get(page) ?? new Set();
  listeners.set(page, active);
  const timeoutError = new Error('Workspace response timed out.');
  const result = new Promise<Result>((resolve, reject) => {
    const listener = (result: Result) => {
      if (!matches(result.call)) return;
      clearTimeout(timer);
      active.delete(listener);
      resolve(result);
    };
    const timer = setTimeout(() => {
      active.delete(listener);
      reject(timeoutError);
    }, 15_000);
    active.add(listener);
  });
  void result.catch(() => {});
  return result;
}

// A server response can arrive before its durable local acknowledgement.
// Wait before reload assertions so a legitimate outbox replay is not mistaken
// for a write caused by subsequent navigation.
export async function waitForWorkspaceIdle(page: Page, userId = 'fixture') {
  await page.waitForFunction(async (userId) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('myactivity', 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      const snapshot = await new Promise<string | undefined>(
        (resolve, reject) => {
          const transaction = db.transaction('workspaces', 'readonly');
          const request = transaction
            .objectStore('workspaces')
            .get(`workspace:${userId}`);
          transaction.oncomplete = () => resolve(request.result);
          transaction.onerror = () => reject(transaction.error);
        },
      );
      return snapshot && JSON.parse(snapshot).queue.length === 0;
    } finally {
      db.close();
    }
  }, userId);
}
