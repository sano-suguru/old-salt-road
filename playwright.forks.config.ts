import { defineConfig } from '@playwright/test'
import standard from './playwright.config'
const baseURL = 'http://127.0.0.1:5241'
export default defineConfig({
  ...standard,
  timeout: 300000,
  testMatch: 'forks.gallery.ts',
  outputDir: 'coverage/forks',
  use: { ...standard.use, baseURL },
  webServer: {
    url: baseURL,
    command: 'vite --mode e2e --bypass-lock --host 127.0.0.1 --port 5241 --strictPort',
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
  },
})
