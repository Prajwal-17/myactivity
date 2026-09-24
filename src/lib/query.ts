import type { Workspace } from '@/src/types';
import { QueryClient } from '@tanstack/react-query';
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false, refetchOnWindowFocus: false },
    mutations: { retry: false },
  },
});
export async function request<T = any>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(`/api${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers },
  });
  const data: any = await response.json();
  if (!response.ok) {
    const error = new Error(
      data.error || 'Unable to connect. Please try again.',
    ) as Error & { status: number };
    error.status = response.status;
    throw error;
  }
  return data;
}
export function fetchWorkspace() {
  return queryClient.fetchQuery({
    queryKey: ['workspace'],
    queryFn: () => request('/workspace'),
    staleTime: 0,
  });
}
export async function saveWorkspace(workspace: Workspace, revision: number) {
  const mutation = queryClient.getMutationCache().build(queryClient, {
    mutationKey: ['workspace', 'save'],
    mutationFn: () =>
      request('/workspace', {
        method: 'PUT',
        body: JSON.stringify({ workspace, revision }),
      }),
    onSuccess: (data) => {
      queryClient.setQueryData(['workspace'], {
        workspace,
        revision: data.revision,
      });
    },
  });
  return mutation.execute(undefined);
}
