import { defineConfig } from '@playwright/test'

const PORT = Number(process.env.E2E_PORT ?? 8543)
const E2E_DIR = process.env.E2E_DIR ?? '/tmp/rubik-trainer-e2e'
const DB_PATH = `${E2E_DIR}/app.db`

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  globalTeardown: './tests/e2e/global-teardown.ts',
  use: {
    baseURL: `https://127.0.0.1:${PORT}`,
    ignoreHTTPSErrors: true,
    trace: 'retain-on-failure',
    launchOptions: {
      executablePath: process.env.CHROMIUM_PATH ?? '/usr/bin/chromium',
      args: [
        '--no-sandbox',
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--enable-unsafe-swiftshader',
      ],
    },
  },
  webServer: {
    // DB riêng trong /tmp: không làm bẩn server/data/app.db của app thật.
    command: `rm -rf ${E2E_DIR} && PORT=${PORT} DB_PATH=${DB_PATH} npm start`,
    url: `https://127.0.0.1:${PORT}/api/health`,
    ignoreHTTPSErrors: true,
    reuseExistingServer: false,
    timeout: 60_000,
  },
})
