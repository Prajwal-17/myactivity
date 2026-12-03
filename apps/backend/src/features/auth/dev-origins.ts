/** Wrangler builds with an empty list in production; development clients are explicitly listed. */
export function devClientOrigins(): readonly string[] {
  return typeof __DEV_CLIENT_ORIGINS__ === 'undefined'
    ? []
    : __DEV_CLIENT_ORIGINS__;
}

export function isDevClientOrigin(origin: string | null): boolean {
  return origin !== null && devClientOrigins().includes(origin);
}
