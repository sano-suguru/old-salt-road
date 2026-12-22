import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:5174'
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH

export default defineConfig({
  workers: 1,
  timeout: 90000,
  testDir: './e2e',
  testMatch: '**/*.e2e.ts',
  use: {
    baseURL,
    browserName: 'chromium',
    launchOptions: executablePath ? { executablePath } : {},
  },
  webServer: {
    command: 'vite --mode e2e --bypass-lock --host 127.0.0.1 --port 5174 --strictPort',
    url: baseURL,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
  },
})
