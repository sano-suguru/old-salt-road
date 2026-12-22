import { defineConfig } from '@playwright/test'
import proof from './playwright.proof.config'

const port = Number(process.env.OSR_TURN_PORT ?? 5221)
const baseURL = `http://127.0.0.1:${port}`
export default defineConfig({
  ...proof,
  testMatch: 'threshold.gallery.ts',
  outputDir: 'coverage/threshold',
  use: { ...proof.use, baseURL },
  webServer: {
    command: `vite --mode e2e --bypass-lock --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
  },
})
