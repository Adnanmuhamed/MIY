import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    testTimeout: 20_000,
    // Two files empty the same test database, so they take turns.
    fileParallelism: !process.env.TEST_DATABASE_URL,
    env: {
      NODE_ENV: 'test',
      // The database tests run only when TEST_DATABASE_URL names a migrated database they may empty.
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? 'postgresql://test:test@localhost:5432/test',
      ADMIN_KEY: 'test-admin-key-that-is-long-enough',
      JWT_ACCESS_SECRET: 'test-access-secret-that-is-at-least-32-chars',
      JWT_REFRESH_SECRET: 'test-refresh-secret-that-is-at-least-32-chars',
      LOG_LEVEL: 'silent',
      AI: 'off',
      // Tests never use the real token, so they can never cost money.
      APIFY_TOKEN: '',
      GEMINI_API_KEY: '',
    },
  },
});
