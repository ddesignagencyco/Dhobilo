import { defineConfig, devices } from '@playwright/test';
import { E2E_API_URL } from './e2e/constants';

const port = Number(process.env.PLAYWRIGHT_PORT ?? 3001);
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? `http://localhost:${port}`;
const apiURL = E2E_API_URL;
const apiPort = Number(new URL(apiURL).port);

export default defineConfig({
  testDir: './e2e',
  testIgnore: ['**/review/**'],
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'en',
      use: { ...devices['Desktop Chrome'], locale: 'en-US', extraHTTPHeaders: { 'Accept-Language': 'en' } },
    },
    {
      name: 'ur',
      use: { ...devices['Desktop Chrome'], locale: 'ur-PK', extraHTTPHeaders: { 'Accept-Language': 'ur' } },
    },
  ],
  webServer: [
    {
      command: `node e2e/mock-api.cjs ${apiPort}`,
      url: `${apiURL}/health`,
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
    },
    {
      command: 'npm run dev',
      url: `${baseURL}/en/login`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: {
        API_BASE_URL: apiURL,
        NEXT_TELEMETRY_DISABLED: '1',
        NODE_ENV: 'development',
      },
    },
  ],
});
