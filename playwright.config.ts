import { defineConfig } from '@playwright/test';

const apiPort = process.env.API_PORT ?? '3000';
const localApiURL = `http://127.0.0.1:${apiPort}`;

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : 4,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['allure-playwright', { resultsDir: 'allure-results', reportMatchers: false }],
  ],
  use: {
    baseURL: process.env.BASE_URL ?? localApiURL,
    trace: 'retain-on-failure',
    actionTimeout: 15_000,
  },
  projects: [
    {
      name: 'API Automation',
    },
  ],
  webServer: {
    command: 'node node_modules/tsx/dist/cli.mjs server/index.ts',
    url: `${localApiURL}/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
