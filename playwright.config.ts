import { defineConfig, devices } from '@playwright/test'
import { SETS, baseUrlOf, type BrowserName } from './e2e/sets'

// `npm run test:e2e` (scripts/e2e.mjs) starts one Playwright per browser at the same time and names the
// browser here. Each browser has its own dev server and emulators (e2e/sets.ts); inside a browser the tests
// run one at a time, because some of them clear every account or sweep every room of their emulators.
const only = process.env.E2E_BROWSER as BrowserName | undefined
if (only !== undefined && !Object.hasOwn(SETS, only)) throw new Error(`E2E_BROWSER: unknown browser "${only}"`)
const runs = (name: BrowserName) => only === undefined || only === name

const browsers = {
  chrome: { channel: 'chrome' },
  webkit: { ...devices['Desktop Safari'] },
}

const servers = {
  chrome: {
    command: `npm run dev -- --port ${SETS.chrome.web} --strictPort`,
    url: baseUrlOf(SETS.chrome),
    reuseExistingServer: true,
  },
  webkit: {
    command: `npm run dev -- --port ${SETS.webkit.web} --strictPort`,
    url: baseUrlOf(SETS.webkit),
    // never reused: a server someone else started would not know these ports, and webkit would use chrome's emulators
    reuseExistingServer: false,
    env: {
      VITE_EMULATOR_DB_PORT: String(SETS.webkit.database),
      VITE_EMULATOR_AUTH_PORT: String(SETS.webkit.auth),
      // two dev servers starting together must not pre-bundle into the same folder
      GIFT_VITE_CACHE: 'node_modules/.vite-webkit',
    },
  },
}

const names = (['chrome', 'webkit'] as const).filter(runs)

export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  timeout: 120_000,
  // Playwright empties its output folder when it starts: the two runs must not empty each other's
  outputDir: only === undefined ? 'test-results/pw' : `test-results/pw-${only}`,
  projects: names.map((name) => ({ name, use: { ...browsers[name], baseURL: baseUrlOf(SETS[name]) } })),
  webServer: names.map((name) => servers[name]),
})
