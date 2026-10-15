import { expect, test } from 'vitest';
import { webApiOrigin } from '../src/lib/api-origin';
const tunnel = 'https://todo-dev-tunnel.prajwal.sh';

test('local Expo web uses a same-site backend when third-party cookies are blocked', () => {
  expect(webApiOrigin(tunnel, 'localhost', true)).toBe('http://localhost:3000');
});

test('production, non-loopback browsers, and server rendering retain the configured backend', () => {
  expect(webApiOrigin(tunnel, 'localhost', false)).toBe(tunnel);
  expect(webApiOrigin(tunnel, 'todo.prajwal.sh', true)).toBe(tunnel);
  expect(webApiOrigin(tunnel, '192.168.31.224', true)).toBe(tunnel);
  expect(webApiOrigin(tunnel, undefined, true)).toBe(tunnel);
});
