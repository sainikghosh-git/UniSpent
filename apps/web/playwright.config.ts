import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  workers: 1,
  timeout: 90000,
  use: { baseURL: 'http://localhost:3000', channel: 'chrome', trace: 'off', screenshot: 'off', video: 'off' },
});
