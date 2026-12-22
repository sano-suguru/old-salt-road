import { defineConfig } from '@playwright/test'
import proof from './playwright.proof.config'

const baseURL = 'http://127.0.0.1:5221'
export default defineConfig({
  ...proof,
  testMatch: 'threshold.gallery.ts',
  outputDir: 'coverage/threshold',
  use: { ...proof.use, baseURL },
  webServer: {
    command: 'vite --mode e2e --bypass-lock --host 127.0.0.1 --port 5221 --strictPort',
    url: baseURL,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
  },
})
