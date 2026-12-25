import { defineConfig } from '@playwright/test';

const PORT = 4321;
const BASE_URL = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: './web/e2e',
  outputDir: './test-results',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  timeout: 60_000,
  expect: { timeout: 8_000 },
  reporter: [['list'], ['html', { outputFolder: 'playwright-report', open: 'never' }]],
  use: {
    baseURL: BASE_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',
    reducedMotion: 'no-preference',
  },
  webServer: {
    command: `npm run site:build && npm run preview --workspace @nocturne/web -- --host 127.0.0.1 --port ${PORT}`,
    url: `${BASE_URL}/editor/`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: {
      SITE_BASE: '/',
      CF_PAGES_URL: BASE_URL,
    },
  },
  projects: [
    {
      name: 'desktop',
      testIgnore: /cross-browser\.spec\.ts/,
      use: { browserName: 'chromium', viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'tablet',
      testIgnore: /cross-browser\.spec\.ts/,
      use: { browserName: 'chromium', viewport: { width: 820, height: 1180 }, hasTouch: true },
    },
    {
      name: 'phone',
      testIgnore: /cross-browser\.spec\.ts/,
      use: {
        browserName: 'chromium',
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
        deviceScaleFactor: 2,
      },
    },
    {
      name: 'firefox',
      testMatch: /cross-browser\.spec\.ts/,
      use: { browserName: 'firefox', viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'webkit',
      testMatch: /cross-browser\.spec\.ts/,
      use: { browserName: 'webkit', viewport: { width: 1440, height: 900 } },
    },
  ],
});
