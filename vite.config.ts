import tailwindcss from '@tailwindcss/postcss';
import vinext from 'vinext';
import { defineConfig } from 'vite';

export default defineConfig(async ({ command, mode }) => {
  const localDev =
    command === 'serve' &&
    mode === 'development' &&
    process.env.NODE_ENV !== 'production' &&
    process.env.TODO_LOCAL_DEV === '1';
  const { cloudflare } = await import('@cloudflare/vite-plugin');
  return {
    define: { __LOCAL_DEV__: JSON.stringify(localDev) },
    css: { postcss: { plugins: [tailwindcss()] } },
    server: localDev
      ? { host: '127.0.0.1', allowedHosts: ['localhost', '127.0.0.1'] }
      : { allowedHosts: ['daycare-reliant-entity.ngrok-free.dev'] },
    plugins: [
      vinext(),
      cloudflare({
        ...(localDev
          ? {
              configPath: 'dev-local/wrangler.jsonc',
              persistState: {
                path: process.env.TODO_LOCAL_STATE ?? '.wrangler/local-dev',
              },
            }
          : {}),
        viteEnvironment: { name: 'rsc', childEnvironments: ['ssr'] },
      }),
    ],
  };
});
