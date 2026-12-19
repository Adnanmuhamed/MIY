import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    // Not read through env() so that `prisma generate` also works without a database (e.g. in CI).
    url: process.env.DATABASE_URL,
  },
});
