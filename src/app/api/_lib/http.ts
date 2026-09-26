export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

// The developer-mode extension pins this ID with manifest.key. Keeping the
// allowlist exact lets its native popup write through the same session without
// trusting arbitrary browser extensions as API origins.
const trustedExtensionOrigin =
  'chrome-extension://hhnnnlneephnomgdpchdpfafcciigcom';

export function verifyRequest(request: Request) {
  if (['GET', 'HEAD'].includes(request.method)) return;
  const origin = request.headers.get('origin');
  if (
    origin &&
    origin !== new URL(request.url).origin &&
    origin !== trustedExtensionOrigin
  )
    throw new ApiError(403, 'This request came from another site.');
}

export async function readBytes(
  request: Request,
  limit = 1024 * 1024,
): Promise<Uint8Array<ArrayBuffer>> {
  const contentLength = Number(request.headers.get('content-length'));
  if (Number.isFinite(contentLength) && contentLength > limit)
    throw new ApiError(413, 'Request is too large.');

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
  if (!request.headers.get('content-type')?.includes('application/json'))
    throw new ApiError(415, 'Expected JSON.');
  const bytes = await readBytes(request);
  try {
    const data: unknown = JSON.parse(new TextDecoder().decode(bytes));
    if (!data || typeof data !== 'object' || Array.isArray(data))
      throw new Error('Expected an object.');
    return data as Record<string, unknown>;
  } catch {
    throw new ApiError(400, 'Invalid request body.');
  }
}
