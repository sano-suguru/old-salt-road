import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:5215'
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
export default defineConfig({
  workers: 1,
  timeout: 600000,
  testDir: './e2e',
  testMatch: [
    'torch.gallery.ts',
    'stairs.gallery.ts',
    'awning.gallery.ts',
    'hazards.gallery.ts',
    'proof.gallery.ts',
    'zoom.gallery.ts',
  ],
  outputDir: 'coverage/proof',
  use: { baseURL, launchOptions: executablePath ? { executablePath } : {} },
  webServer: {
    command: 'vite --mode e2e --bypass-lock --host 127.0.0.1 --port 5215 --strictPort',
    url: baseURL,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
  },
})
