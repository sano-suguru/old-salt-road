import { defineConfig } from '@playwright/test'
import release from './playwright.release.config'

const port = Number(process.env.OSR_TURN_PORT ?? 5216)
const baseURL = `http://127.0.0.1:${port}`
export default defineConfig({
  ...release,
  testMatch: 'sight.volley.ts',
  outputDir: 'coverage/sight',
  use: { ...release.use, baseURL },
  webServer: {
    command: `vite preview --bypass-lock --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
  },
})
