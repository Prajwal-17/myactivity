import { QueryClient } from '@tanstack/react-query';
import { createApiClient } from '@myactivity/shared/api';
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false, refetchOnWindowFocus: false },
    mutations: { retry: false },
  },
});
const api = createApiClient({ baseURL: '/api' });
export const request = api.request;
export const fetchResources = api.resources;
export const fetchSession = api.session;
