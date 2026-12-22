import { defineConfig } from '@playwright/test'
const baseURL = 'http://127.0.0.1:5175'
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
export default defineConfig({
  workers: 1,
  timeout: 90000,
  testDir: './e2e',
  testMatch: '**/*.release.ts',
  outputDir: 'test-results/release',
  use: {
    baseURL,
    viewport: { width: 1280, height: 720 },
    browserName: 'chromium',
    launchOptions: executablePath ? { executablePath } : {},
  },
  webServer: {
    command: 'vite preview --bypass-lock --host 127.0.0.1 --port 5175 --strictPort',
    url: baseURL,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
  },
})
