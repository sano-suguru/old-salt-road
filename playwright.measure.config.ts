import { defineConfig } from '@playwright/test'
if (process.env.OSR_TURNS && process.env.OSR_BRIEF !== '1')
  throw Error('本計測には --turns を付けず、単独で実行してください')
const port = Number(process.env.OSR_TURN_PORT ?? 5191)
const baseURL = `http://127.0.0.1:${port}`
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
    command: `vite preview --bypass-lock --outDir coverage/measure --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
  },
})
