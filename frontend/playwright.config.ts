import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  use: { baseURL: process.env.CHEMTRACK_TEST_URL ?? 'http://127.0.0.1:8000' },
});
