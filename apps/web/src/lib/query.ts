import { QueryClient } from '@tanstack/react-query';
import { createApiClient } from '@myactivity/shared/api';
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false, refetchOnWindowFocus: false },
    mutations: { retry: false },
  },
});
let account: string | null = null;
let unauthorized = () => {};
export const setUnauthorizedHandler = (handler: () => void) => {
  unauthorized = handler;
};
export const setRequestAccount = (id: string | null) => {
  account = id;
};
export const apiClient = createApiClient({
  baseURL: '/api',
  headers: (): HeadersInit =>
    account ? { 'X-MyActivity-Account': account } : {},
  onUnauthorized: (headers) => {
    if (headers.get('X-MyActivity-Account') === account) unauthorized();
  },
});
const api = apiClient;
export const request = api.request;
export const fetchResources = api.resources;
export const fetchSession = createApiClient({ baseURL: '/api' }).session;
