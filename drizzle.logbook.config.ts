import { defineConfig } from 'drizzle-kit';

// The rebuild's database (logbook.db); it shares no tables with drizzle.config.ts.
export default defineConfig({
  schema: './src/logbook/db/schema.ts',
  out: './src/logbook/db/migrations',
  dialect: 'sqlite',
  driver: 'expo'
});
