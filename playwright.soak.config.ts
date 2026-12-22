import { defineConfig } from '@playwright/test'
const baseURL = 'http://127.0.0.1:5189'
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
export default defineConfig({
  workers: 1,
  timeout: 5400000,
  testDir: './e2e',
  testMatch: '**/*.soak.ts',
  outputDir: 'coverage/soak-results',
  use: {
    baseURL,
    viewport: { width: 1280, height: 720 },
    browserName: 'chromium',
    launchOptions: executablePath ? { executablePath } : {},
  },
  webServer: {
    command: 'vite preview --bypass-lock --host 127.0.0.1 --port 5189 --strictPort',
    url: baseURL,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
  },
})
