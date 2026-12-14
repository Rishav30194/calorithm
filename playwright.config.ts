import { defineConfig, devices } from '@playwright/test'

const port = 4173
const isCi = process.env.CI !== undefined

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: true,
  retries: isCi ? 1 : 0,
  reporter: isCi ? 'github' : 'list',
  use: {
    // The production build is served under the GitHub Pages path.
    baseURL: `http://localhost:${port}/calorithm/`,
    // Local runs don't retry, so they keep a trace of every failure instead; otherwise an
    // intermittent failure leaves nothing to read. Traces land in test-results/.
    trace: isCi ? 'on-first-retry' : 'retain-on-failure',
  },
  projects: [
    {
      name: 'phone',
      use: { ...devices['Pixel 7'], viewport: { width: 360, height: 740 } },
    },
    {
      // Only what a wide window or a mouse changes (decision 0094): tests tagged @desktop.
      // They must not change a shared user's profile, since the phone project runs them too.
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
      grep: /@desktop/,
    },
  ],
  webServer: {
    // Serves the production build; `check:full` builds it first with the local Supabase keys.
    command: `npm run preview -- --port ${port} --strictPort`,
    url: `http://localhost:${port}/calorithm/`,
    reuseExistingServer: !isCi,
  },
})
