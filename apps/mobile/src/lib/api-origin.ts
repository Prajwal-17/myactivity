export function validateApiOrigin(value: string | undefined) {
  if (!value)
    return {
      error:
        'Set EXPO_PUBLIC_API_URL in apps/mobile/.env to your authenticated MyActivity backend.',
      origin: '',
    };
  try {
    const url = new URL(value);
    const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if (
      (url.protocol !== 'https:' && !(loopback && url.protocol === 'http:')) ||
      url.username ||
      url.password ||
      url.pathname !== '/' ||
      url.search ||
      url.hash
    )
      throw new Error('Invalid origin');
    return { origin: url.origin, error: null };
  } catch {
    return {
      origin: '',
      error:
        'EXPO_PUBLIC_API_URL must be an HTTPS origin without a path or credentials.',
    };
  }
}

export function webApiOrigin(
  configured: string | undefined,
  hostname: string | undefined,
  development: boolean,
) {
  return development &&
    hostname &&
    ['localhost', '127.0.0.1', '[::1]'].includes(hostname)
    ? `http://${hostname}:5173`
    : configured;
}
