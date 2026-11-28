import tailwindcss from '@tailwindcss/postcss';
import { fileURLToPath } from 'node:url';
import { defineConfig, type ViteDevServer } from 'vite';
import { expoDevOrigins } from './scripts/expo-dev-origins.ts';
import { developmentApiOrigin } from '@myactivity/shared/api/development';

// Split vendor code into dependency-family chunks. This keeps the entry graph
// cacheable and every emitted chunk below Vite's 500 kB warning threshold, while
// pnpm's nested `.pnpm/.../node_modules` paths still resolve to their package.
function packageName(id: string) {
  const marker = id.lastIndexOf('node_modules');
  if (marker === -1) return null;
  const segments = id
    .slice(marker + 'node_modules'.length)
    .split(/[\\/]/)
    .filter(Boolean);
  return segments[0]?.startsWith('@')
    ? `${segments[0]}/${segments[1]}`
    : (segments[0] ?? null);
}

function byPackage(names: readonly string[], prefixes: readonly string[] = []) {
  return (id: string) => {
    const name = packageName(id);
    return (
      name !== null &&
      (names.includes(name) ||
        prefixes.some(
          (prefix) => name === prefix || name.startsWith(`${prefix}-`),
        ))
    );
  };
}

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
    environments: {
      client: {
        build: {
          rolldownOptions: {
            output: {
              codeSplitting: {
                groups: [
                  {
                    name: 'react',
                    test: byPackage(['react', 'react-dom', 'scheduler']),
                    priority: 30,
                  },
                  {
                    name: 'router',
                    test: byPackage([
                      '@tanstack/react-router',
                      '@tanstack/router-core',
                      '@tanstack/history',
                      '@tanstack/react-query',
                      '@tanstack/query-core',
                      '@tanstack/store',
                    ]),
                    priority: 20,
                  },
                  {
                    name: 'auth',
                    test: byPackage([
                      'better-auth',
                      '@better-auth',
                      '@better-fetch',
                      '@noble',
                      'jose',
                    ]),
                    priority: 20,
                  },
                  {
                    name: 'markdown',
                    test: byPackage(
                      [
                        'react-markdown',
                        'unified',
                        'bail',
                        'trough',
                        'devlop',
                        'vfile',
                        'vfile-message',
                        'property-information',
                        'html-url-attributes',
                        'trim-lines',
                        'comma-separated-tokens',
                        'space-separated-tokens',
                        'ccount',
                        'decode-named-character-reference',
                        'longest-streak',
                        'markdown-table',
                        'zwitch',
                        'is-plain-obj',
                        'github-slugger',
                      ],
                      [
                        'remark',
                        'rehype',
                        'micromark',
                        'mdast',
                        'hast',
                        'unist',
                        'character-entities',
                      ],
                    ),
                    priority: 15,
                  },
                  {
                    name: 'radix',
                    test: byPackage(
                      ['radix-ui', '@floating-ui'],
                      ['@radix-ui'],
                    ),
                    priority: 10,
                  },
                  {
                    name: 'calendar',
                    test: byPackage(['react-day-picker', 'date-fns']),
                    priority: 10,
                  },
                  {
                    name: 'motion',
                    test: byPackage([
                      'motion',
                      'framer-motion',
                      'motion-dom',
                      'motion-utils',
                    ]),
                    priority: 10,
                  },
                  {
                    name: 'drag',
                    test: byPackage([
                      '@dnd-kit/core',
                      '@dnd-kit/sortable',
                      '@dnd-kit/utilities',
                      '@dnd-kit/accessibility',
                    ]),
                    priority: 10,
                  },
                  {
                    name: 'vendor',
                    test: (id: string) => id.includes('node_modules'),
                    priority: 1,
                    minSize: 20 * 1024,
                    maxSize: 350 * 1024,
                  },
                ],
              },
            },
          },
        },
      },
    },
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
