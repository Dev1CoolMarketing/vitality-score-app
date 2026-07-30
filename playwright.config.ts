import { defineConfig, devices } from '@playwright/test';

const port = 19006;
const externalBaseUrl = process.env.PLAYWRIGHT_BASE_URL;

export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  use: {
    baseURL: externalBaseUrl || `http://localhost:${port}`,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: externalBaseUrl ? undefined : {
    command: 'npm run web -- --port 19006',
    url: `http://localhost:${port}`,
    reuseExistingServer: false,
    stdout: 'ignore',
    stderr: 'pipe',
    timeout: 120_000,
    env: {
      EXPO_PUBLIC_DISABLE_LOADER: 'true',
      EXPO_PUBLIC_DISABLE_BOOT_OVERLAY: 'true',
      EXPO_PUBLIC_CMS_URL: 'http://localhost:3939/cms',
    },
  },
});
