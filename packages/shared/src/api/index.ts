import type {
  Attachment,
  Project,
  TaskResource,
  User,
  WeeklyNote,
} from '../domain/index';
import { taskResourceSchema } from '../domain/types';
import type { QueryFunctionContext } from '@tanstack/query-core';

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
    const response = await send(base + path, {
      ...options,
      headers,
      credentials: config.credentials ?? 'same-origin',
      cache: 'no-store',
      signal: options.signal ?? AbortSignal.timeout(30000),
    });
    const data: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      if (response.status === 401) await config.onUnauthorized?.(headers);
      const message =
        data && typeof data === 'object' && 'error' in data
          ? String(data.error || '')
          : '';
      throw new ApiError(
        response.status,
        message || 'Unable to connect. Please try again.',
      );
    }
    return data as T;
  }
  return {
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
          ({ id, name, color, archived, position }) => ({
            id,
            name,
            color,
            archived,
            position,
          }),
        ),
        // Read tolerance (plans/05 §4.3): unknown keys from newer writers are
        // dropped and a missing `end_time` keeps old servers parseable.
        tasks: tasks.tasks.map((row) => {
          const parsed = taskResourceSchema.parse(row);
          return { ...parsed, end_time: parsed.end_time ?? null };
        }),
        hasAttachments: tasks.hasAttachments ?? {},
      };
    },
    attachments: (taskId: string, signal?: AbortSignal) =>
      request<{ attachments: Attachment[] }>(
        `/tasks/${encodeURIComponent(taskId)}/attachments`,
        { signal },
      ),
    week: (week: string, signal?: AbortSignal) =>
      request<{ weeklyNote: WeeklyNote }>(`/weeks/${week}`, { signal }),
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
  week: (week: string) => ({
    queryKey: [...accountKey(userId), 'week', week],
    queryFn: ({ signal }: QueryFunctionContext) => api.week(week, signal),
  }),
});
