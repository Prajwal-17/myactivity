import { request } from '@/src/lib/query';

export function planningRead<T>(path: string, signal?: AbortSignal) {
  return request<T>('/planning/' + path, { signal });
}
export function planningWrite<T>(
  path: string,
  body: Record<string, unknown>,
  method = 'POST',
) {
  return request<T>('/planning/' + path, {
    method,
    body: JSON.stringify(body),
  });
}
