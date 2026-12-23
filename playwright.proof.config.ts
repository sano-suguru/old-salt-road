import { defineConfig } from '@playwright/test'

const port = Number(process.env.OSR_TURN_PORT ?? 5215)
const baseURL = `http://127.0.0.1:${port}`
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
export default defineConfig({
  workers: 1,
  timeout: 600000,
  testDir: './e2e',
  testMatch: [
    'torch.gallery.ts',
    'works.gallery.ts',
    'stairs.gallery.ts',
    'hut.gallery.ts',
    'rivergate.gallery.ts',
    'drawbar.gallery.ts',
    'haul.gallery.ts',
    'cart-contact.gallery.ts',
    'awning.gallery.ts',
    'hazards.gallery.ts',
    'nearview.gallery.ts',
    'eaves.gallery.ts',
    'proof.gallery.ts',
    'zoom.gallery.ts',
    'rewind.gallery.ts',
    'ward-return.gallery.ts',
  ],
  outputDir: 'coverage/proof',
  use: { baseURL, launchOptions: executablePath ? { executablePath } : {} },
  webServer: {
    command: `vite --mode e2e --bypass-lock --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
  },
})
