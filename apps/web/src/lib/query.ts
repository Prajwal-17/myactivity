import { QueryClient } from '@tanstack/react-query';
import {
  ApiError,
  createApiClient,
  type ApiClient,
} from '@myactivity/shared/api';
import { WorkspaceChannel } from '@myactivity/shared/api/workspace-channel';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false, refetchOnWindowFocus: false },
    mutations: { retry: false },
  },
});
export const trashQueryKey = (account?: string) => ['trash', account] as const;

let current: ApiClient | null = null;
let unauthorized = () => {};
export const setUnauthorizedHandler = (handler: () => void) => {
  unauthorized = handler;
};

export function clearRequestAccount() {
  current = null;
}

export function openRequestAccount(id: string) {
  const channel = new WorkspaceChannel({
    origin: window.location.origin,
    account: id,
  });
  const api = createApiClient({
    baseURL: '/api',
    channel,
    headers: () => {
      if (current !== api)
        throw new Error('The account changed. This operation was stopped.');
      return { 'X-MyActivity-Account': id };
    },
    onUnauthorized: () => {
      if (current === api) unauthorized();
    },
  });
  current = api;
  return { api, channel };
}

export const request: ApiClient['request'] = (path, options) => {
  if (!current)
    return Promise.reject(new ApiError(401, 'Please sign in to continue.'));
  return current.request(path, options);
};
export const onWorkspaceReady = (callback: () => void) =>
  current?.channel?.subscribe((event) => {
    if (event === 'ready') callback();
  }) ?? (() => {});
export const fetchSession = createApiClient({ baseURL: '/api' }).session;
