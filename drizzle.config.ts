import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  out: './drizzle-v2/generated',
  schema: './db/schema.ts',
  dialect: 'sqlite',
});
