import { defineConfig } from 'vite';

// Keep the mobile tunnel on Vite's development port while the built preview
// uses Vite's own default preview port.
export default defineConfig({
  optimizeDeps: { noDiscovery: true, include: [] },
  server: {
    host: 'localhost',
    strictPort: true,
    allowedHosts: ['myactivity-dev-tunnel.prajwal.sh'],
    proxy: {
      '^/': {
        target: `http://localhost:${process.env.MYACTIVITY_WEB_PORT ?? '4173'}`,
        ws: true,
      },
    },
  },
});
