/** Keep origins explicit: never derive trusted domains from client-supplied headers. */
export function authOrigins(value: unknown): string[] {
  let values: unknown = value;
  // Cloudflare exposes JSON bindings as arrays; process.env serializes them as JSON.
  if (typeof values === 'string' && values.trim().startsWith('[')) {
    try {
      values = JSON.parse(values);
    } catch {
      throw new Error(
        'BETTER_AUTH_URL must be an origin or a valid list of origins.',
      );
    }
  }
  const list = Array.isArray(values) ? values : [values];
  if (!list.every((entry) => typeof entry === 'string'))
    throw new Error('BETTER_AUTH_URL must contain only URL strings.');
  const entries = (list as string[]).flatMap((entry) =>
    entry.split(/[,\s]+/).filter(Boolean),
  );
  if (!entries.length)
    throw new Error('BETTER_AUTH_URL must contain at least one app origin.');
  return [
    ...new Set(
      entries.map((entry) => {
        let url: URL;
        try {
          url = new URL(entry);
        } catch {
          throw new Error(
            'BETTER_AUTH_URL must contain full URLs separated by commas.',
          );
        }
        const local = ['localhost', '127.0.0.1', '[::1]'].includes(
          url.hostname,
        );
        if (
          (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) ||
          url.username ||
          url.password ||
          url.pathname !== '/' ||
          url.search ||
          url.hash ||
          url.host.includes('*')
        )
          throw new Error(
            'BETTER_AUTH_URL entries must be HTTPS origins without paths, credentials, or wildcards. HTTP is allowed for localhost.',
          );
        return url.origin;
      }),
    ),
  ];
}
