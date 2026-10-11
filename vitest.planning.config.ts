import path from 'node:path';
import { defineConfig } from 'vitest/config';
export default defineConfig({
  resolve: { alias: { '@': path.resolve(import.meta.dirname, '.') } },
  test: {
    environment: 'node',
    include: ['tests/planning.browser.ts'],
    testTimeout: 180000,
  },
});
