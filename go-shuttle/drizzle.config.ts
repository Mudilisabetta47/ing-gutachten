import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/server/db/schema.ts',
  out: './drizzle',
  // Only needed for commands that connect (push, studio); generating migrations does not.
  dbCredentials: { url: process.env.DATABASE_URL ?? 'postgres://localhost:5432/goshuttle' },
});
