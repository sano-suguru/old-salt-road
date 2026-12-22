import { defineConfig } from '@playwright/test'
const baseURL = 'http://127.0.0.1:5191'
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
export default defineConfig({
  workers: 1,
  timeout: 240000,
  testDir: './e2e',
  testMatch: '**/*.bench.ts',
  outputDir: 'coverage/scene-results',
  use: {
    baseURL,
    browserName: 'chromium',
    launchOptions: executablePath ? { executablePath } : {},
  },
  webServer: {
    command:
      'vite preview --bypass-lock --outDir coverage/measure --host 127.0.0.1 --port 5191 --strictPort',
    url: baseURL,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
  },
})
