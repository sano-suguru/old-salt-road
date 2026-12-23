import { defineConfig } from '@playwright/test'
import standard from './playwright.config'
const port = Number(process.env.OSR_TURN_PORT ?? 5241)
const baseURL = `http://127.0.0.1:${port}`
export default defineConfig({
  ...standard,
  timeout: 300000,
  testMatch: [
    'forks.gallery.ts',
    'compass.gallery.ts',
    'clues.gallery.ts',
    'poacher.gallery.ts',
    'rookery.gallery.ts',
    'placard.gallery.ts',
    'crown.gallery.ts',
    'wayfarers.gallery.ts',
    'tavern.gallery.ts',
    'marsh.gallery.ts',
    'millrace.gallery.ts',
    'lintel.gallery.ts',
  ],
  outputDir: 'coverage/forks',
  use: { ...standard.use, baseURL },
  webServer: {
    url: baseURL,
    command: `vite --mode e2e --bypass-lock --host 127.0.0.1 --port ${port} --strictPort`,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
  },
})
