import { defineConfig } from '@playwright/test'

// Runs against the production build (service worker, CSP and all) on the installed Chrome.
// E2E_BASE_URL=https://… runs the same specs against a deployed site instead (npm run test:e2e:live).
const live = process.env.E2E_BASE_URL

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: live ?? 'http://localhost:4173',
    channel: 'chrome',
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    locale: 'en-IN',
    timezoneId: 'Asia/Kolkata',
    serviceWorkers: 'allow',
  },
  webServer: live
    ? undefined
    : {
        command: 'npm run preview',
        url: 'http://localhost:4173',
        reuseExistingServer: false,
        timeout: 60_000,
      },
})
