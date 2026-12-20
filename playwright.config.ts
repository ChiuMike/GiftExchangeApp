import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  timeout: 120_000,
  use: { baseURL: 'http://127.0.0.1:5173/GiftExchangeApp/' },
  projects: [
    { name: 'chrome', use: { channel: 'chrome' } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  webServer: {
    command: 'npm run dev -- --port 5173 --strictPort',
    url: 'http://127.0.0.1:5173/GiftExchangeApp/',
    reuseExistingServer: true,
  },
})
