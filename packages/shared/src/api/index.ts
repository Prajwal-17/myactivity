import type { Attachment, Project, TaskResource, User } from '../domain/index';
import type { QueryFunctionContext } from '@tanstack/query-core';
import type { WorkspaceChannel } from './workspace-channel';
import { workspaceCommand } from './workspace-protocol';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export type Resources = {
  projects: Project[];
  tasks: TaskResource[];
  hasAttachments: Record<string, boolean>;
};

export function createApiClient(config: {
  baseURL: string;
  headers?: () => HeadersInit | Promise<HeadersInit>;
  fetch?: typeof fetch;
  credentials?: RequestCredentials;
  channel?: WorkspaceChannel;
  onUnauthorized?: (requestHeaders: Headers) => void | Promise<void>;
}) {
  const base = config.baseURL.replace(/\/$/, '');
  const send = config.fetch ?? fetch;
  async function request<T = unknown>(
    path: string,
    options: RequestInit = {},
  ): Promise<T> {
    if (!path.startsWith('/') || path.startsWith('//'))
      throw new Error('Invalid API path.');
    const headers = new Headers(await config.headers?.());
    new Headers(options.headers).forEach((value, key) =>
      headers.set(key, value),
    );
    if (typeof options.body === 'string' && !headers.has('Content-Type'))
      headers.set('Content-Type', 'application/json');
    const signal = options.signal ?? AbortSignal.timeout(30000);
    const command = config.channel && workspaceCommand(path, options.method);
    let status = 0;
    let data: unknown;
    let useHttp = !config.channel || !command;
    if (config.channel && command) {
      const body =
        typeof options.body === 'string'
          ? (JSON.parse(options.body) as Record<string, unknown>)
          : undefined;
      try {
        ({ status, data } = await config.channel.call(
          { ...command, body },
          signal,
        ));
      } catch (error) {
        if (command.operation !== 'attachmentList' || signal.aborted)
          throw error;
        useHttp = true;
      }
    }
    if (useHttp) {
      const response = await send(base + path, {
        ...options,
        headers,
        credentials: config.credentials ?? 'same-origin',
        cache: 'no-store',
        signal,
      });
      status = response.status;
      data = await response.json().catch(() => null);
    }
    if (status < 200 || status >= 300) {
      if (status === 401) await config.onUnauthorized?.(headers);
      const message =
        data && typeof data === 'object' && 'error' in data
          ? String(data.error || '')
          : '';
      throw new ApiError(
        status,
        message || 'Unable to connect. Please try again.',
      );
    }
    return data as T;
  }
  return {
    channel: config.channel,
    request,
    session: (signal?: AbortSignal) =>
      request<{ user: User }>('/me', { signal }),
    resources: async (signal?: AbortSignal): Promise<Resources> => {
      const [projects, tasks] = await Promise.all([
        request<{ projects: Project[] }>('/projects', { signal }),
        request<{
          tasks: TaskResource[];
          hasAttachments?: Record<string, boolean>;
        }>('/tasks', { signal }),
      ]);
      return {
        projects: projects.projects.map(
          ({ id, name, description, color, archived, position, headings }) => ({
            id,
            name,
            description: description ?? '',
            color,
            archived,
            position,
            ...(headings?.length && { headings }),
          }),
        ),
        tasks: tasks.tasks,
        hasAttachments: tasks.hasAttachments ?? {},
      };
    },
    attachments: (taskId: string, signal?: AbortSignal) =>
      request<{ attachments: Attachment[] }>(
        `/tasks/${encodeURIComponent(taskId)}/attachments`,
        { signal },
      ),
  };
}
export type ApiClient = ReturnType<typeof createApiClient>;
export const accountKey = (userId: string) => ['account', userId] as const;
export const resourceQueries = (api: ApiClient, userId: string) => ({
  workspace: () => ({
    queryKey: [...accountKey(userId), 'workspace'],
    queryFn: ({ signal }: QueryFunctionContext) => api.resources(signal),
    staleTime: 30000,
  }),
  attachments: (taskId: string) => ({
    queryKey: [...accountKey(userId), 'attachments', taskId],
    queryFn: ({ signal }: QueryFunctionContext) =>
      api.attachments(taskId, signal),
  }),
});
