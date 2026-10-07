import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import { verifyRequest } from '../src/app/api/_lib/http';

const manifest = JSON.parse(
  await readFile('extension/manifest.json', 'utf8'),
);

describe('extension', () => {
  it('manifest is a minimal MV3 toolbar extension', () => {
    expect(manifest.manifest_version).toBe(3);
    expect(manifest.permissions).toEqual(['storage']);
    expect(manifest.action.default_popup).toBe('popup.html');
    expect(manifest.key).toBeTruthy();
    expect(manifest.options_ui.open_in_tab).toBe(true);
    expect(manifest.host_permissions).toEqual([
      'https://todo.prajwal.sh/*',
      'https://todo.prajwalreddy-dev.workers.dev/*',
      'http://localhost:3000/*',
      'http://127.0.0.1:3000/*',
    ]);
    expect(manifest.content_security_policy.extension_pages).toMatch(
      /script-src 'self'/,
    );
  });

  it('the API CSRF guard trusts only the pinned extension origin', () => {
    const extensionHeaders = {
      origin: 'chrome-extension://hhnnnlneephnomgdpchdpfafcciigcom',
    };
    const webHeaders = {
      origin: 'chrome-extension://another-extension',
    };
    expect(() =>
      verifyRequest(
        new Request('https://todo.prajwal.sh/api/tasks', {
          method: 'POST',
          headers: extensionHeaders,
        }),
      ),
    ).not.toThrow();
    try {
      verifyRequest(
        new Request('https://todo.prajwal.sh/api/tasks', {
          method: 'POST',
          headers: webHeaders,
        }),
      );
      throw new Error('should have thrown');
    } catch (error: any) {
      expect(error?.status).toBe(403);
    }
  });

  it('origin validation only accepts the configured app origins', async () => {
    const source = await readFile('extension/origin.js', 'utf8');
    const transformed = source
      .replace(/export const /g, 'const ')
      .replace(/export function /g, 'function ')
      .replace(/export async function /g, 'async function ')
      .replace(/export \{[^}]+\};?/g, '');
    const context: any = {
      URL,
      chrome: { storage: { local: { get: async () => ({}) } } },
    };
    vm.runInNewContext(
      `${transformed}\nthis.result = { appOrigin, defaultOrigin, allowedOrigins };`,
      context,
    );
    expect(context.result.appOrigin()).toBe('https://todo.prajwal.sh');
    expect(context.result.appOrigin('http://localhost:3000/')).toBe(
      'http://localhost:3000',
    );
    for (const value of [
      'https://todo.prajwal.sh/tasks',
      'https://user:pass@todo.prajwal.sh',
      'https://example.com',
      'javascript:alert(1)',
    ])
      expect(() => context.result.appOrigin(value)).toThrow();
  });

  it('extension pages and icon asset are packaged', async () => {
    for (const file of [
      'popup.html',
      'popup.js',
      'popup.css',
      'options.html',
      'options.js',
      'options.css',
      'api.js',
      'date.js',
      'origin.js',
      'icon-192.png',
    ]) {
      const contents = await readFile('extension/' + file);
      expect(contents.length > 0, `${file} should not be empty`).toBe(true);
    }
  });
});
