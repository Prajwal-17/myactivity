import tailwindcss from '@tailwindcss/postcss';
import { fileURLToPath } from 'node:url';
import { defineConfig, type ViteDevServer } from 'vite';
import { expoDevOrigins } from './scripts/expo-dev-origins.ts';
import { developmentApiOrigin } from '@myactivity/shared/api/development';

export default defineConfig(async ({ command, mode }) => {
  const localDev =
    command === 'serve' &&
    mode === 'development' &&
    process.env.NODE_ENV !== 'production' &&
    process.env.MYACTIVITY_LOCAL_DEV === '1';
  const { cloudflare } = await import('@cloudflare/vite-plugin');
  const devOrigins =
    command === 'serve' &&
    mode === 'development' &&
    process.env.NODE_ENV !== 'production'
      ? localDev
        ? [
            'http://localhost:8081',
            'http://127.0.0.1:8081',
            'http://[::1]:8081',
            developmentApiOrigin,
          ]
        : expoDevOrigins()
      : [];
  return {
    define: {
      __LOCAL_DEV__: JSON.stringify(localDev),
      __DEV_CLIENT_ORIGINS__: JSON.stringify(devOrigins),
    },
    css: { postcss: { plugins: [tailwindcss()] } },
    resolve: {
      alias: {
        // Vite does not read the tsconfig `paths` mapping (`@/*` → `./*`), so
        // the dev server — including the Worker environment and its dependency
        // scan — needs this alias to resolve `@/` imports.
        '@': fileURLToPath(new URL('.', import.meta.url)),
      },
    },
    server: localDev
      ? {
          host: '127.0.0.1',
          allowedHosts: [
            'localhost',
            '127.0.0.1',
            new URL(developmentApiOrigin).hostname,
          ],
        }
      : { allowedHosts: ['myactivity-dev-tunnel.prajwal.sh'] },
    plugins: [
      (await import('@vitejs/plugin-react')).default(),
      {
        name: 'myactivity-expo-dev-cors',
        apply: 'serve',
        configureServer(server: ViteDevServer) {
          // The Worker API is same-origin in production. Handle only the
          // explicit local Expo API origins here, including credentialed
          // preflights; they must run before the Cloudflare Worker middleware.
          server.middlewares.use((request, response, next) => {
            const origin = request.headers.origin;
            if (
              !request.url?.startsWith('/api/') ||
              !origin ||
              !devOrigins.includes(origin)
            )
              return next();
            response.setHeader('Access-Control-Allow-Origin', origin);
            response.setHeader('Access-Control-Allow-Credentials', 'true');
            response.setHeader('Vary', 'Origin');
            if (request.method === 'OPTIONS') {
              response.setHeader(
                'Access-Control-Allow-Methods',
                'GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS',
              );
              response.setHeader(
                'Access-Control-Allow-Headers',
                'Content-Type, Authorization, X-MyActivity-Account',
              );
              response.setHeader('Cache-Control', 'no-store');
              response.statusCode = 204;
              response.end();
              return;
            }
            next();
          });
        },
      },
      cloudflare({
        // Build the Worker into dist/server so the generated wrangler config
        // keeps the same path the deploy and test scripts expect.
        viteEnvironment: { name: 'server' },
        ...(localDev
          ? {
              configPath: 'dev-local/wrangler.jsonc',
              persistState: {
                path:
                  process.env.MYACTIVITY_LOCAL_STATE ?? '.wrangler/local-dev',
              },
            }
          : {}),
      }),
    ],
  };
});
