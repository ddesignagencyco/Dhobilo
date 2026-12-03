import { defineConfig, devices } from '@playwright/test';

/**
 * Full-role review suite. Runs against a real stack (production build + real API),
 * not the mocked API used by the fast CI smoke tests in playwright.config.ts.
 *
 *   npm run build -w @dhoblio/web
 *   npx playwright test --config=playwright.review.config.ts
 */
const baseURL = process.env.REVIEW_BASE_URL ?? 'http://localhost:3001';

export default defineConfig({
  testDir: './e2e/review',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 8 * 60_000,
  expect: { timeout: 15_000 },
  outputDir: '../../.run/review-artifacts',
  reporter: [['list'], ['html', { open: 'never', outputFolder: '../../.run/review-report' }]],
  use: {
    ...devices['Desktop Chrome'],
    baseURL,
    locale: 'en-US',
    extraHTTPHeaders: { 'Accept-Language': 'en' },
    geolocation: { latitude: 31.5204, longitude: 74.3587 },
    permissions: ['geolocation'],
    navigationTimeout: 60_000,
    actionTimeout: 15_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'review' }],
  webServer: {
    command: 'npm run start',
    url: `${baseURL}/en/login`,
    reuseExistingServer: true,
    timeout: 120_000,
    env: { NEXT_TELEMETRY_DISABLED: '1' },
  },
});
