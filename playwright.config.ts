import { defineConfig } from '@playwright/test'

const port = Number(process.env.OSR_TURN_PORT ?? 5174)
const baseURL = `http://127.0.0.1:${port}`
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
    command: `vite --mode e2e --bypass-lock --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
  },
})
