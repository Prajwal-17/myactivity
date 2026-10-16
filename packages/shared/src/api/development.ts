export const developmentApiOrigin = 'https://myactivity-dev-tunnel.prajwal.sh';

/** Only the isolated loopback backend or our explicit development tunnel. */
export function isDevelopmentApiOrigin(origin: string): boolean {
  try {
    const url = new URL(origin);
    return (
      url.origin === origin &&
      (origin === developmentApiOrigin ||
        (url.protocol === 'http:' &&
          ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)))
    );
  } catch {
    return false;
  }
}
