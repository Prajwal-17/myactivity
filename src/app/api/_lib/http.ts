export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export function fail(message: string): never {
  throw new ApiError(400, message);
}
export function verifyRequest(request: Request) {
  if (['GET', 'HEAD'].includes(request.method)) return;
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin)
    throw new ApiError(403, 'This request came from another site.');
  const image =
    new URL(request.url).pathname.startsWith('/api/v2/images/') &&
    request.method === 'PUT';
  const type = request.headers.get('content-type') || '';
  if (
    request.method !== 'DELETE' &&
    !type.includes('application/json') &&
    !(image && /^image\/(jpeg|png|webp)$/.test(type))
  )
    throw new ApiError(415, 'Expected JSON.');
  if (
    Number(request.headers.get('content-length')) >
    (image
      ? 5 * 1024 * 1024
      : new URL(request.url).pathname === '/api/workspace'
        ? 2_000_000
        : 1024 * 1024)
  )
    throw new ApiError(413, 'Request is too large.');
}
export async function readBytes(
  request: Request,
  limit = 1024 * 1024,
): Promise<Uint8Array<ArrayBuffer>> {
  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        throw new ApiError(413, 'Request is too large.');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return bytes;
}
export async function readJson(
  request: Request,
): Promise<Record<string, unknown>> {
  const bytes = await readBytes(request);
  try {
    const data = JSON.parse(new TextDecoder().decode(bytes));
    if (!data || typeof data !== 'object' || Array.isArray(data))
      fail('Invalid task.');
    return data;
  } catch {
    fail('Invalid task.');
  }
}
