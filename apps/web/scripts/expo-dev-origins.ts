import { networkInterfaces } from 'node:os';

/** Only Metro on this computer, never an entire LAN or tunnel provider. */
export function expoDevOrigins(): string[] {
  const hosts = ['localhost', '127.0.0.1', '[::1]'];
  for (const addresses of Object.values(networkInterfaces()))
    for (const address of addresses ?? [])
      if (!address.internal && address.family === 'IPv4')
        hosts.push(address.address);
  return [...new Set(hosts)].map((host) => `http://${host}:8081`);
}
