import { defineConfig } from '@playwright/test'

const port = Number(process.env.HERZ_PORT ?? 5174)
const baseURL = `http://127.0.0.1:${port}`
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH

export default defineConfig({
  workers: 1,
  forbidOnly: !!process.env.CI,
  reporter: [['list'], ['./e2e/shard.ts']],
  timeout: 180000,
  testDir: './e2e',
  testMatch: '**/*.e2e.ts',
  use: {
    baseURL,
    browserName: 'chromium',
    launchOptions: {
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
      ...(executablePath ? { executablePath } : {}),
    },
  },
  webServer: {
    command: `vite --mode playwright --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
  },
})
