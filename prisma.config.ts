import nextEnv from '@next/env';
import {defineConfig} from 'prisma/config';
nextEnv.loadEnvConfig(process.cwd(),process.env.NODE_ENV!=='production');
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {path: 'prisma/migrations', seed: 'tsx prisma/seed.ts'},
  // A URL is only required for database commands, not generate/validate.
  datasource: {url: process.env.DIRECT_URL || process.env.DATABASE_URL || ''},
});
