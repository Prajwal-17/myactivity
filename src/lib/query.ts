import { QueryClient } from '@tanstack/react-query';
import type { Project, TaskResource, User } from '@/src/types';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false, refetchOnWindowFocus: false },
    mutations: { retry: false },
  },
});

type ErrorResponse = { error?: string };

export async function request<T = unknown>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  if (typeof options.body === 'string' && !headers.has('Content-Type'))
    headers.set('Content-Type', 'application/json');
  const response = await fetch('/api' + path, {
    ...options,
    headers,
    cache: 'no-store',
  });
  const data: unknown = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errorMessage =
      data && typeof data === 'object' && 'error' in data
        ? String((data as ErrorResponse).error || '')
        : '';
    const error = new Error(
      errorMessage || 'Unable to connect. Please try again.',
    ) as Error & { status: number };
    error.status = response.status;
    throw error;
  }
  return data as T;
}

export async function fetchResources() {
  const [projectResult, taskResult] = await Promise.all([
    request<{ projects: Project[] }>('/projects'),
    request<{
      tasks: TaskResource[];
      attachmentCounts?: Record<string, number>;
    }>('/tasks'),
  ]);
  return {
    projects: projectResult.projects,
    tasks: taskResult.tasks,
    attachmentCounts: taskResult.attachmentCounts ?? {},
  };
}

export function fetchSession() {
  return request<{ user: User }>('/me');
}
