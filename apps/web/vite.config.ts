import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/postcss';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig(({ command, mode }) => {
  const localDev =
    mode === 'isolated' ||
    (command === 'serve' &&
      process.env.NODE_ENV !== 'production' &&
      mode === 'development' &&
      process.env.MYACTIVITY_LOCAL_DEV === '1');
  const target =
    process.env.MYACTIVITY_WORKER_ORIGIN ??
    `http://localhost:${process.env.MYACTIVITY_WORKER_PORT ?? '8787'}`;
  const port = process.env.MYACTIVITY_WEB_PORT;
  const previewTarget =
    process.env.MYACTIVITY_PREVIEW_WORKER_ORIGIN ??
    process.env.MYACTIVITY_WORKER_ORIGIN ??
    `http://localhost:${process.env.MYACTIVITY_WORKER_PORT ?? '8787'}`;
  return {
    define: { __LOCAL_DEV__: JSON.stringify(localDev) },
    plugins: [react()],
    resolve: { alias: { '@': fileURLToPath(new URL('.', import.meta.url)) } },
    css: { postcss: { plugins: [tailwindcss()] } },
    server: {
      host: 'localhost',
      port: port ? Number(port) : undefined,
      strictPort: true,
      allowedHosts: ['myactivity-dev-tunnel.prajwal.sh'],
      proxy: {
        '/api': { target, ws: true },
        '/health': { target },
      },
    },
    preview: {
      host: 'localhost',
      port: port ? Number(port) : undefined,
      strictPort: true,
      allowedHosts: ['myactivity-dev-tunnel.prajwal.sh'],
      proxy: {
        '/api': { target: previewTarget, ws: true },
        '/health': { target: previewTarget },
      },
    },
  };
});
